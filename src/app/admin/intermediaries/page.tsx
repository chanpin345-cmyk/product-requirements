'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Landmark, CheckCircle2, XCircle, Clock, Eye, FileText, Building2, Copy, KeyRound, Sparkles, FolderSearch, Shield } from 'lucide-react';
import { INTERMEDIARY_TYPE_CONFIG, getStoredIntermediaries, saveStoredIntermediaries, type IntermediaryType } from '@/lib/intermediary-utils';
import { DataPagination } from '@/components/common/data-pagination';
import {
  getEnterpriseOnboardingCleanupStatus,
  getEnterpriseOnboardingRecord,
} from '@/lib/enterprise-onboarding';

type ReviewStatus = 'pending' | 'approved' | 'rejected';

interface IntermediaryApplication {
  id: string;
  companyName: string;
  type: IntermediaryType;
  status: ReviewStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewer?: string;
  rejectReason?: string;
  licenseNumber: string;
  licenseExpiry: string;
  regulator: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  documents: { name: string; type: string; size: string }[];
  institutionCode?: string; // 平台机构码（审核通过后生成）
}

// 机构类型 → 机构码前缀
const TYPE_CODE_PREFIX: Record<IntermediaryType, string> = {
  licensed_entity: 'LIC',
  law_firm: 'LAW',
  accounting_firm: 'ACC',
  security_audit_firm: 'SEC',
  fund_secretary: 'FSC',
  rating_agency: 'RAT',
  valuation_agency: 'VAL',
};

// 生成机构码：RWA-{TYPE}-{6位大写字母数字}
function generateInstitutionCode(type: IntermediaryType): string {
  const prefix = TYPE_CODE_PREFIX[type];
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `RWA-${prefix}-${suffix}`;
}

const mockApplications: IntermediaryApplication[] = [
  {
    id: 'INT-001',
    companyName: '华盛证券有限公司',
    type: 'licensed_entity',
    status: 'pending',
    submittedAt: '2025-04-26 10:30',
    licenseNumber: 'VASP-2024-0089',
    licenseExpiry: '2026-12-31',
    regulator: '香港证监会 (SFC)',
    contactPerson: '张伟明',
    contactEmail: 'zhang@huasheng-securities.hk',
    contactPhone: '+852-2888-8888',
    documents: [
      { name: '虚拟资产服务提供商牌照.pdf', type: 'PDF', size: '2.3 MB' },
      { name: '公司注册证书.pdf', type: 'PDF', size: '1.1 MB' },
      { name: '商业登记证.pdf', type: 'PDF', size: '0.5 MB' },
    ],
  },
  {
    id: 'INT-002',
    companyName: '金杜律师事务所',
    type: 'law_firm',
    status: 'pending',
    submittedAt: '2025-04-27 14:15',
    licenseNumber: 'LF-2023-0456',
    licenseExpiry: '2027-06-30',
    regulator: '中国司法部',
    contactPerson: '李明辉',
    contactEmail: 'li@kingwood-law.com',
    contactPhone: '+86-21-6888-8888',
    documents: [
      { name: '律师事务所执业许可证.pdf', type: 'PDF', size: '1.8 MB' },
      { name: '公司注册证书.pdf', type: 'PDF', size: '0.9 MB' },
    ],
  },
  {
    id: 'INT-003',
    companyName: '普华永道会计师事务所',
    type: 'accounting_firm',
    status: 'approved',
    submittedAt: '2025-04-20 09:00',
    reviewedAt: '2025-04-22 16:30',
    reviewer: '管理员A',
    licenseNumber: 'CPA-2022-0078',
    licenseExpiry: '2026-03-31',
    regulator: '中国财政部',
    contactPerson: '王建国',
    contactEmail: 'wang@pwc.com',
    contactPhone: '+86-10-6588-8888',
    documents: [
      { name: '会计师事务所执业证书.pdf', type: 'PDF', size: '2.0 MB' },
      { name: 'CPA执业许可证.pdf', type: 'PDF', size: '1.5 MB' },
    ],
    institutionCode: 'RWA-ACC-K7M3P9',
  },
  {
    id: 'INT-004',
    companyName: '慢雾科技有限公司',
    type: 'security_audit_firm',
    status: 'rejected',
    submittedAt: '2025-04-18 11:00',
    reviewedAt: '2025-04-19 10:30',
    reviewer: '管理员B',
    rejectReason: '提交的资质文件不完整，缺少安全审计资质认证证书。请补充后重新提交。',
    licenseNumber: 'SA-2024-0123',
    licenseExpiry: '2025-12-31',
    regulator: '国家互联网应急中心',
    contactPerson: '陈志远',
    contactEmail: 'chen@slowmist.com',
    contactPhone: '+86-755-8888-8888',
    documents: [
      { name: '信息安全服务资质.pdf', type: 'PDF', size: '1.6 MB' },
    ],
  },
];

function loadApplications(): IntermediaryApplication[] {
  const stored = getStoredIntermediaries();
  if (!stored.length) return mockApplications;
  const mapped: IntermediaryApplication[] = stored.map((item, index) => ({
    id: item.id || `INT-${String(index + 1).padStart(3, '0')}`,
    companyName: item.name,
    type: item.type,
    status: (item.status === 'approved' ? 'approved' : item.status === 'rejected' ? 'rejected' : 'pending') as ReviewStatus,
    submittedAt: new Date(item.registeredAt).toLocaleString('zh-CN'),
    reviewedAt: item.status === 'approved' || item.status === 'rejected' ? new Date(item.updatedAt).toLocaleString('zh-CN') : undefined,
    reviewer: item.status === 'approved' || item.status === 'rejected' ? '当前管理员' : undefined,
    rejectReason: item.rejectionReason,
    licenseNumber: item.licenseNumber || '-',
    licenseExpiry: item.licenseExpiry || '-',
    regulator: item.type === 'licensed_entity' ? '香港证监会 (SFC)' : '行业监管机构',
    contactPerson: item.contactPerson,
    contactEmail: item.contactEmail,
    contactPhone: item.contactPhone || '-',
    documents: item.documents.map((doc) => ({
      name: doc.fileName || doc.name,
      type: 'PDF',
      size: doc.fileSize || '2.0 MB',
    })),
    institutionCode: item.status === 'approved' ? item.licenseNumber || undefined : undefined,
  }));

  // 演示兜底：确保每个审核状态至少有一条样例，避免演示流程出现空白页。
  const ensureStatusSample = (status: ReviewStatus) => {
    if (mapped.some((item) => item.status === status)) return;
    const sample = mockApplications.find((item) => item.status === status);
    if (!sample) return;
    mapped.push({
      ...sample,
      id: `DEMO-${sample.id}`,
    });
  };
  ensureStatusSample('pending');
  ensureStatusSample('approved');
  ensureStatusSample('rejected');
  return mapped;
}

const statusConfig: Record<ReviewStatus, { label: string; icon: typeof Clock; color: string }> = {
  pending: { label: '待审核', icon: Clock, color: 'bg-yellow-100 text-yellow-800' },
  approved: { label: '已通过', icon: CheckCircle2, color: 'bg-green-100 text-green-800' },
  rejected: { label: '已拒绝', icon: XCircle, color: 'bg-red-100 text-red-800' },
};

const onboardingStatusBadgeClass = {
  submitted: 'bg-blue-100 text-blue-700',
  missing: 'bg-slate-100 text-slate-700',
  expiring: 'bg-amber-100 text-amber-700',
  invalid: 'bg-red-100 text-red-700',
} as const;

export default function AdminIntermediariesPage() {
  const [applications, setApplications] = useState<IntermediaryApplication[]>(loadApplications());
  const [selectedApp, setSelectedApp] = useState<IntermediaryApplication | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [activeTab, setActiveTab] = useState('pending');
  const [pageByTab, setPageByTab] = useState<Record<string, number>>({ pending: 1, approved: 1, rejected: 1, all: 1 });
  const [approvedCodeDialog, setApprovedCodeDialog] = useState<{ open: boolean; code: string; name: string }>({ open: false, code: '', name: '' });
  const [copied, setCopied] = useState(false);
  const pageSize = 8;

  const pendingApps = applications.filter((a) => a.status === 'pending');
  const approvedApps = applications.filter((a) => a.status === 'approved');
  const rejectedApps = applications.filter((a) => a.status === 'rejected');
  const issuedInstitutionCodes = approvedApps.filter((app) => app.institutionCode).length;
  const cleanupCount = applications.filter((app) => {
    const onboardingRecord = getEnterpriseOnboardingRecord('intermediary', app.contactEmail);
    const cleanup = getEnterpriseOnboardingCleanupStatus(onboardingRecord, new Date(app.submittedAt).toISOString());
    return cleanup.status === 'invalid';
  }).length;

  const handleViewDetail = (app: IntermediaryApplication) => {
    setSelectedApp(app);
    setDetailOpen(true);
  };

  const handleApprove = () => {
    if (!selectedApp) return;
    const code = generateInstitutionCode(selectedApp.type);
    setApplications((prev) =>
      prev.map((a) =>
        a.id === selectedApp.id
          ? { ...a, status: 'approved' as ReviewStatus, reviewedAt: new Date().toLocaleString('zh-CN'), reviewer: '当前管理员', institutionCode: code }
          : a
      )
    );
    const stored = getStoredIntermediaries();
    const idx = stored.findIndex((item) => item.id === selectedApp.id || item.contactEmail === selectedApp.contactEmail);
    if (idx >= 0) {
      stored[idx] = {
        ...stored[idx],
        status: 'approved',
        rejectionReason: undefined,
        updatedAt: new Date().toISOString(),
      };
      saveStoredIntermediaries(stored);
    }
    setApproveDialogOpen(false);
    setDetailOpen(false);
    setApprovedCodeDialog({ open: true, code, name: selectedApp.companyName });
    toast.success('机构注册申请已通过', {
      description: `${selectedApp.companyName} 已通过审核并生成平台机构码。`,
    });
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleReject = () => {
    if (!selectedApp || !rejectReason.trim()) {
      toast.error('请填写拒绝原因');
      return;
    }
    setApplications((prev) =>
      prev.map((a) =>
        a.id === selectedApp.id
          ? { ...a, status: 'rejected' as ReviewStatus, reviewedAt: new Date().toLocaleString('zh-CN'), reviewer: '当前管理员', rejectReason: rejectReason.trim() }
          : a
      )
    );
    const stored = getStoredIntermediaries();
    const idx = stored.findIndex((item) => item.id === selectedApp.id || item.contactEmail === selectedApp.contactEmail);
    if (idx >= 0) {
      stored[idx] = {
        ...stored[idx],
        status: 'rejected',
        rejectionReason: rejectReason.trim(),
        updatedAt: new Date().toISOString(),
      };
      saveStoredIntermediaries(stored);
    }
    setRejectDialogOpen(false);
    setRejectReason('');
    setDetailOpen(false);
    toast.success('机构注册申请已驳回', {
      description: `${selectedApp.companyName} 可根据补正意见重新提交资料。`,
    });
  };

  const renderTable = (apps: IntermediaryApplication[], tabKey: string) => {
    if (apps.length === 0) {
      return (
        <div className="text-center py-12 text-muted-foreground">
          <Landmark className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p>暂无记录</p>
        </div>
      );
    }

    const currentPage = pageByTab[tabKey] || 1;
    const paginatedApps = apps.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>编号</TableHead>
              <TableHead>机构名称</TableHead>
              <TableHead>类型</TableHead>
              <TableHead>执照编号</TableHead>
              <TableHead>平台机构码</TableHead>
              <TableHead>提交时间</TableHead>
              <TableHead>材料引导状态</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
          {paginatedApps.map((app) => {
            const typeConfig = INTERMEDIARY_TYPE_CONFIG[app.type];
            const status = statusConfig[app.status];
            const StatusIcon = status.icon;
            const onboardingRecord = getEnterpriseOnboardingRecord('intermediary', app.contactEmail);
            const cleanup = getEnterpriseOnboardingCleanupStatus(onboardingRecord, new Date(app.submittedAt).toISOString());
            return (
              <TableRow key={app.id}>
                <TableCell className="font-mono text-sm">{app.id}</TableCell>
                <TableCell className="font-medium">{app.companyName}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">{typeConfig.label}</Badge>
                </TableCell>
                <TableCell className="font-mono text-sm">{app.licenseNumber}</TableCell>
                <TableCell>
                  {app.institutionCode ? (
                    <div className="flex items-center gap-1.5">
                      <code className="text-xs font-mono bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200">{app.institutionCode}</code>
                      <button onClick={() => copyCode(app.institutionCode!)} className="text-slate-400 hover:text-slate-700">
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{app.submittedAt}</TableCell>
                <TableCell>
                  <div className="space-y-1">
                    <Badge className={onboardingStatusBadgeClass[cleanup.status]}>
                      {cleanup.label}
                    </Badge>
                    <p className="max-w-[220px] text-xs text-muted-foreground">{cleanup.description}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className={status.color}>
                    <StatusIcon className="h-3 w-3 mr-1" />
                    {status.label}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => handleViewDetail(app)}>
                      <Eye className="h-4 w-4 mr-1" />
                      查看
                    </Button>
                    {app.status === 'pending' && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-green-600 hover:text-green-700"
                          onClick={() => {
                            setSelectedApp(app);
                            setApproveDialogOpen(true);
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4 mr-1" />
                          通过
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => {
                            setSelectedApp(app);
                            setRejectDialogOpen(true);
                          }}
                        >
                          <XCircle className="h-4 w-4 mr-1" />
                          拒绝
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          </TableBody>
        </Table>
        <DataPagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={apps.length}
          onPageChange={(page) => setPageByTab((prev) => ({ ...prev, [tabKey]: page }))}
        />
      </>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">中介机构审核</h1>
          <p className="text-muted-foreground mt-1">审核中介机构准入，并衔接其在资产中心承担的交付物、募资钱包和持续运营任务。</p>
        </div>
        <div className="flex items-center gap-4">
          <Card className="px-4 py-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-500" />
              <span className="text-sm">待审核: <strong>{pendingApps.length}</strong></span>
            </div>
          </Card>
          <Button asChild variant="outline" size="sm" className="gap-1">
            <Link href="/admin/assets?tab=initial-review">
              <FolderSearch className="h-4 w-4" />
              资产中心
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">待审核申请</p>
            <p className="mt-2 text-2xl font-bold">{pendingApps.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">已通过机构</p>
            <p className="mt-2 text-2xl font-bold">{approvedApps.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">待补正机构</p>
            <p className="mt-2 text-2xl font-bold">{rejectedApps.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">已发放机构码</p>
            <p className="mt-2 text-2xl font-bold">{issuedInstitutionCodes}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">超期可清理</p>
            <p className="mt-2 text-2xl font-bold">{cleanupCount}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending">
            待审核 <Badge variant="secondary" className="ml-1">{pendingApps.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="approved">已通过</TabsTrigger>
          <TabsTrigger value="rejected">已拒绝</TabsTrigger>
          <TabsTrigger value="all">全部</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <Card>
            <CardContent className="pt-6">{renderTable(pendingApps, 'pending')}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="approved">
          <Card>
            <CardContent className="pt-6">{renderTable(approvedApps, 'approved')}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="rejected">
          <Card>
            <CardContent className="pt-6">{renderTable(rejectedApps, 'rejected')}</CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="all">
          <Card>
            <CardContent className="pt-6">{renderTable(applications, 'all')}</CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>中介机构详情</DialogTitle>
            <DialogDescription>查看机构注册申请详情和资质材料</DialogDescription>
          </DialogHeader>
          {selectedApp && (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-end gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/assets?tab=initial-review">
                    <FolderSearch className="mr-1 h-4 w-4" />
                    前往资产中心
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/admin/compliance">
                    <Shield className="mr-1 h-4 w-4" />
                    合规数据中心
                  </Link>
                </Button>
              </div>
              {/* Basic Info */}
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-3 flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  基本信息
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">机构名称</p>
                    <p className="font-medium">{selectedApp.companyName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">机构类型</p>
                    <Badge variant="outline">{INTERMEDIARY_TYPE_CONFIG[selectedApp.type].label}</Badge>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">执照编号</p>
                    <p className="font-mono">{selectedApp.licenseNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">执照到期日</p>
                    <p>{selectedApp.licenseExpiry}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">监管机构</p>
                    <p>{selectedApp.regulator}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">提交时间</p>
                    <p>{selectedApp.submittedAt}</p>
                  </div>
                </div>
              </div>

              {/* Contact Info */}
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-3">联系信息</h3>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">联系人</p>
                    <p className="font-medium">{selectedApp.contactPerson}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">邮箱</p>
                    <p className="font-mono text-sm">{selectedApp.contactEmail}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">电话</p>
                    <p>{selectedApp.contactPhone}</p>
                  </div>
                </div>
              </div>

              {/* Documents */}
              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-3 flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  资质文件
                </h3>
                <div className="space-y-2">
                  {selectedApp.documents.map((doc, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{doc.name}</p>
                          <p className="text-xs text-muted-foreground">{doc.type} - {doc.size}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm">查看</Button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Review Info */}
              {selectedApp.status !== 'pending' && (
                <div>
                  <h3 className="font-semibold text-sm text-muted-foreground mb-3">审核信息</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">审核人</p>
                      <p>{selectedApp.reviewer}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">审核时间</p>
                      <p>{selectedApp.reviewedAt}</p>
                    </div>
                  </div>
                  {selectedApp.institutionCode && (
                    <div className="mt-3 p-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <KeyRound className="h-4 w-4 text-emerald-700" />
                          <p className="text-sm font-medium text-emerald-900">平台机构码</p>
                        </div>
                        <button onClick={() => copyCode(selectedApp.institutionCode!)} className="text-xs text-emerald-700 hover:text-emerald-900 flex items-center gap-1">
                          <Copy className="h-3 w-3" />
                          复制
                        </button>
                      </div>
                      <p className="mt-1 text-lg font-mono font-bold text-emerald-700 tracking-wider">{selectedApp.institutionCode}</p>
                      <p className="mt-1 text-xs text-emerald-700/70">该机构可在中介机构门户中查看此机构码</p>
                    </div>
                  )}
                  {selectedApp.rejectReason && (
                    <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <p className="text-sm text-red-800">拒绝原因: {selectedApp.rejectReason}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              {selectedApp.status === 'pending' && (
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button
                    variant="outline"
                    className="text-red-600 border-red-200 hover:bg-red-50"
                    onClick={() => {
                      setDetailOpen(false);
                      setRejectDialogOpen(true);
                    }}
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    拒绝申请
                  </Button>
                  <Button
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => {
                      setDetailOpen(false);
                      setApproveDialogOpen(true);
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    通过审核
                  </Button>
                </div>
              )}

              <div>
                <h3 className="font-semibold text-sm text-muted-foreground mb-3">快速注册后引导材料状态</h3>
                {(() => {
                  const onboardingRecord = getEnterpriseOnboardingRecord('intermediary', selectedApp.contactEmail);
                  const cleanup = getEnterpriseOnboardingCleanupStatus(
                    onboardingRecord,
                    new Date(selectedApp.submittedAt).toISOString(),
                  );
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Badge className={onboardingStatusBadgeClass[cleanup.status]}>{cleanup.label}</Badge>
                        <span className="text-sm text-muted-foreground">{cleanup.description}</span>
                      </div>
                      {onboardingRecord?.materials?.length ? (
                        <div className="grid gap-2">
                          {onboardingRecord.materials.map((material) => (
                            <div
                              key={`${selectedApp.id}-${material.type}`}
                              className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2"
                            >
                              <span className="text-sm text-muted-foreground">{material.label}</span>
                              <span className="text-sm font-medium">{material.fileName}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
                          当前仅完成快速注册，尚未补齐营业执照/企业证照、公司授权书、被授权人身份证正反面照。
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Approve Dialog */}
      <AlertDialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认通过审核</AlertDialogTitle>
            <AlertDialogDescription>
              确认通过 <strong>{selectedApp?.companyName}</strong> 的注册申请？
              <br />
              <span className="inline-flex items-center gap-1.5 mt-2 text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                通过后系统将自动生成<strong>平台机构码</strong>，该机构可在中介机构门户登录后查看。
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleApprove} className="bg-green-600 hover:bg-green-700">
              确认通过并生成机构码
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 审核通过 - 机构码展示弹窗 */}
      <Dialog open={approvedCodeDialog.open} onOpenChange={(o) => setApprovedCodeDialog((prev) => ({ ...prev, open: o }))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              审核已通过
            </DialogTitle>
            <DialogDescription>
              <strong>{approvedCodeDialog.name}</strong> 的注册申请已通过审核，系统已为该机构生成平台机构码。
            </DialogDescription>
          </DialogHeader>
          <div className="p-5 rounded-xl bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 border-2 border-emerald-200 text-center">
            <div className="flex items-center justify-center gap-1.5 mb-2 text-xs text-emerald-700 uppercase tracking-wider font-medium">
              <KeyRound className="h-3.5 w-3.5" />
              平台机构码
            </div>
            <div className="font-mono text-2xl font-bold text-emerald-700 tracking-wider mb-3">
              {approvedCodeDialog.code}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => copyCode(approvedCodeDialog.code)}
              className="border-emerald-300 text-emerald-700 hover:bg-emerald-100"
            >
              {copied ? (
                <><CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> 已复制</>
              ) : (
                <><Copy className="h-3.5 w-3.5 mr-1.5" /> 复制机构码</>
              )}
            </Button>
          </div>
          <div className="text-xs text-slate-500 space-y-1 mt-2">
            <p>• 该机构码唯一标识此机构在 RWA 平台的身份</p>
            <p>• 机构登录中介机构门户后,工作台首页将自动显示此机构码</p>
            <p>• 系统已通过邮件通知 {selectedApp?.contactEmail || '联系邮箱'}</p>
          </div>
          <DialogFooter className="mt-2">
            <Button onClick={() => setApprovedCodeDialog((prev) => ({ ...prev, open: false }))}>完成</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>拒绝申请</AlertDialogTitle>
            <AlertDialogDescription>
              拒绝 <strong>{selectedApp?.companyName}</strong> 的注册申请，请填写拒绝原因。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            placeholder="请输入拒绝原因..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={4}
          />
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setRejectReason('')}>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReject}
              className="bg-red-600 hover:bg-red-700"
            >
              确认拒绝
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
