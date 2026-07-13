'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { 
  Building2, 
  Search, 
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  FileText,
  AlertCircle,
  Shield,
  FolderSearch,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { getAllIssuers, reviewIssuer, submitIssuerKYB } from '@/contexts/auth-context';
import type { IssuerUser, IssuerApprovalStatus } from '@/contexts/auth-context';
import {
  getEnterpriseOnboardingCleanupStatus,
  getEnterpriseOnboardingRecord,
} from '@/lib/enterprise-onboarding';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { DataPagination } from '@/components/common/data-pagination';

type FilterStatus = 'all' | IssuerApprovalStatus;

const statusLabels: Record<IssuerApprovalStatus | 'all', string> = {
  all: '全部',
  pending_kyb: '待上传证照',
  kyb_pending_review: '待审核',
  kyb_approved: '已通过',
  kyb_rejected: '已拒绝',
  suspended: '已停用',
};

const statusBadgeClass: Record<IssuerApprovalStatus, string> = {
  pending_kyb: 'bg-gray-100 text-gray-700',
  kyb_pending_review: 'bg-amber-100 text-amber-700',
  kyb_approved: 'bg-green-100 text-green-700',
  kyb_rejected: 'bg-red-100 text-red-700',
  suspended: 'bg-red-100 text-red-700',
};

const onboardingStatusBadgeClass = {
  submitted: 'bg-blue-100 text-blue-700',
  missing: 'bg-slate-100 text-slate-700',
  expiring: 'bg-amber-100 text-amber-700',
  invalid: 'bg-red-100 text-red-700',
} as const;

export default function IssuerReviewPage() {
  const [issuers, setIssuers] = useState<IssuerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [selectedIssuer, setSelectedIssuer] = useState<IssuerUser | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const loadIssuers = async () => {
    setLoading(true);
    const data = await getAllIssuers();
    setIssuers(data);
    setLoading(false);
  };

  useEffect(() => {
    loadIssuers();
  }, []);

  const filteredIssuers = issuers.filter(issuer => {
    const matchesSearch = 
      issuer.companyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issuer.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      issuer.registrationNumber.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = filterStatus === 'all' || issuer.approvalStatus === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterStatus]);

  const paginatedIssuers = filteredIssuers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const pendingCount = issuers.filter((issuer) => issuer.approvalStatus === 'kyb_pending_review').length;
  const approvedCount = issuers.filter((issuer) => issuer.approvalStatus === 'kyb_approved').length;
  const rejectedCount = issuers.filter((issuer) => issuer.approvalStatus === 'kyb_rejected').length;
  const cleanupCount = issuers.filter((issuer) => {
    const cleanup = getEnterpriseOnboardingCleanupStatus(
      getEnterpriseOnboardingRecord('issuer', issuer.email),
      issuer.createdAt,
    );
    return cleanup.status === 'invalid';
  }).length;

  const handleApprove = async (issuer: IssuerUser) => {
    setProcessing(true);
    const result = await reviewIssuer(issuer.email, true);
    if (result.success) {
      await loadIssuers();
      setShowDetailModal(false);
      setSelectedIssuer(null);
    }
    setProcessing(false);
  };

  const handleRequestUpload = async (issuer: IssuerUser) => {
    if (issuer.approvalStatus !== 'pending_kyb') return;
    await submitIssuerKYB(issuer.email, {
      businessLicense: '待补充_企业证照.pdf',
    });
    await loadIssuers();
  };

  const handleReject = async () => {
    if (!selectedIssuer) return;
    setProcessing(true);
    const result = await reviewIssuer(selectedIssuer.email, false, rejectReason);
    if (result.success) {
      await loadIssuers();
      setShowRejectModal(false);
      setShowDetailModal(false);
      setSelectedIssuer(null);
      setRejectReason('');
    }
    setProcessing(false);
  };

  const openDetail = (issuer: IssuerUser) => {
    setSelectedIssuer(issuer);
    setShowDetailModal(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">发行方管理</h1>
          <p className="text-gray-500">管理发行方准入、KYB资料与后续进入资产中心的首发申请链路。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1">
            <Link href="/admin/assets?tab=initial-review">
              <FolderSearch className="h-4 w-4" />
              前往资产中心
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1">
            <Link href="/admin/compliance">
              <Shield className="h-4 w-4" />
              合规数据中心
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">待审核发行方</p>
              <p className="text-2xl font-bold text-gray-900">{pendingCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100">
              <CheckCircle className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">已通过准入</p>
              <p className="text-2xl font-bold text-gray-900">{approvedCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100">
              <XCircle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">待补正/已拒绝</p>
              <p className="text-2xl font-bold text-gray-900">{rejectedCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
              <AlertCircle className="h-5 w-5 text-slate-700" />
            </div>
            <div>
              <p className="text-sm text-gray-500">超期可清理</p>
              <p className="text-2xl font-bold text-gray-900">{cleanupCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="搜索公司名称、邮箱或注册号..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            {/* Status Filter */}
            <div className="flex gap-2 flex-wrap">
              {(Object.keys(statusLabels) as FilterStatus[]).map((status) => (
                <Button
                  key={status}
                  variant={filterStatus === status ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilterStatus(status)}
                  className={filterStatus === status ? 'bg-purple-600 hover:bg-purple-700' : ''}
                >
                  {statusLabels[status]}
                  {status !== 'all' && status !== 'kyb_approved' && status !== 'kyb_rejected' && (
                    <Badge variant="secondary" className="ml-2 bg-white/20">
                      {issuers.filter(i => i.approvalStatus === status).length}
                    </Badge>
                  )}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>发行方列表</CardTitle>
          <CardDescription>共 {filteredIssuers.length} 个发行方</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredIssuers.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Building2 className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p>暂无发行方</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-gray-500">公司信息</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">联系方式</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">注册时间</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">材料引导状态</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">状态</th>
                    <th className="text-left py-3 px-4 font-medium text-gray-500">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedIssuers.map((issuer) => (
                    <tr key={issuer.id} className="border-b hover:bg-gray-50">
                      {(() => {
                        const onboardingRecord = getEnterpriseOnboardingRecord('issuer', issuer.email);
                        const cleanup = getEnterpriseOnboardingCleanupStatus(onboardingRecord, issuer.createdAt);
                        return (
                          <>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 bg-indigo-100 rounded-full flex items-center justify-center">
                            <Building2 className="h-5 w-5 text-indigo-600" />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{issuer.companyName}</p>
                            <p className="text-sm text-gray-500">{issuer.registrationNumber}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-sm text-gray-900">{issuer.contactName}</p>
                        <p className="text-sm text-gray-500">{issuer.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-sm text-gray-900">
                          {new Date(issuer.createdAt).toLocaleDateString('zh-CN')}
                        </p>
                        <p className="text-sm text-gray-500">
                          {new Date(issuer.createdAt).toLocaleTimeString('zh-CN')}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <Badge className={onboardingStatusBadgeClass[cleanup.status]}>
                            {cleanup.label}
                          </Badge>
                          <p className="text-xs text-gray-500 max-w-[220px]">{cleanup.description}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge className={statusBadgeClass[issuer.approvalStatus]}>
                          {statusLabels[issuer.approvalStatus]}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-2">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => openDetail(issuer)}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            详情
                          </Button>
                          {issuer.approvalStatus === 'pending_kyb' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                              onClick={() => handleRequestUpload(issuer)}
                            >
                              <FileText className="h-4 w-4 mr-1" />
                              催提交证照
                            </Button>
                          )}
                          {issuer.approvalStatus === 'kyb_pending_review' && (
                            <>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                className="text-green-600 hover:text-green-700 hover:bg-green-50"
                                onClick={() => handleApprove(issuer)}
                                disabled={processing}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                通过
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                onClick={() => {
                                  setSelectedIssuer(issuer);
                                  setShowRejectModal(true);
                                }}
                                disabled={processing}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                拒绝
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                          </>
                        );
                      })()}
                    </tr>
                  ))}
                </tbody>
              </table>
              <DataPagination
                currentPage={currentPage}
                pageSize={pageSize}
                totalItems={filteredIssuers.length}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Modal */}
      <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>发行方详情</DialogTitle>
            <DialogDescription>
              {selectedIssuer?.companyName} - KYB认证材料
            </DialogDescription>
          </DialogHeader>
          
          {selectedIssuer && (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <h3 className="font-medium text-gray-900">基本信息</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-gray-500">公司名称</p>
                    <p className="font-medium">{selectedIssuer.companyName}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">统一社会信用代码</p>
                    <p className="font-medium">{selectedIssuer.registrationNumber}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">国家/地区</p>
                    <p className="font-medium">{selectedIssuer.country}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">城市</p>
                    <p className="font-medium">{selectedIssuer.city}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-gray-500">注册地址</p>
                    <p className="font-medium">{selectedIssuer.address}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">当前审核状态</p>
                    <Badge className={statusBadgeClass[selectedIssuer.approvalStatus]}>
                      {statusLabels[selectedIssuer.approvalStatus]}
                    </Badge>
                  </div>
                  {selectedIssuer.website && (
                    <div className="col-span-2">
                      <p className="text-gray-500">官网</p>
                      <p className="font-medium">{selectedIssuer.website}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Contact Info */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <h3 className="font-medium text-gray-900">联系人信息</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-gray-500">联系人</p>
                    <p className="font-medium">{selectedIssuer.contactName}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">邮箱</p>
                    <p className="font-medium">{selectedIssuer.email}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">手机号</p>
                    <p className="font-medium">{selectedIssuer.contactPhone}</p>
                  </div>
                </div>
              </div>

              {/* KYB Documents */}
              {selectedIssuer.kybDocuments && (
                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <h3 className="font-medium text-gray-900">KYB认证材料</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-gray-500">公司注册证书</p>
                      <p className="font-medium flex items-center gap-2">
                        {selectedIssuer.kybDocuments.businessLicense ? (
                          <>
                            <FileText className="h-4 w-4 text-green-600" />
                            {selectedIssuer.kybDocuments.businessLicense}
                          </>
                        ) : (
                          <span className="text-red-500">未上传</span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">公司章程</p>
                      <p className="font-medium flex items-center gap-2">
                        {selectedIssuer.kybDocuments.articlesOfAssociation ? (
                          <>
                            <FileText className="h-4 w-4 text-green-600" />
                            {selectedIssuer.kybDocuments.articlesOfAssociation}
                          </>
                        ) : (
                          <span className="text-red-500">未上传</span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">地址证明</p>
                      <p className="font-medium flex items-center gap-2">
                        {selectedIssuer.kybDocuments.companyAddressProof ? (
                          <>
                            <FileText className="h-4 w-4 text-green-600" />
                            {selectedIssuer.kybDocuments.companyAddressProof}
                          </>
                        ) : (
                          <span className="text-red-500">未上传</span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500">持股结构图</p>
                      <p className="font-medium flex items-center gap-2">
                        {selectedIssuer.kybDocuments.shareholdingStructure ? (
                          <>
                            <FileText className="h-4 w-4 text-green-600" />
                            {selectedIssuer.kybDocuments.shareholdingStructure}
                          </>
                        ) : (
                          <span className="text-gray-400">未上传</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <h3 className="font-medium text-gray-900">快速注册后引导材料状态</h3>
                {(() => {
                  const onboardingRecord = getEnterpriseOnboardingRecord('issuer', selectedIssuer.email);
                  const cleanup = getEnterpriseOnboardingCleanupStatus(onboardingRecord, selectedIssuer.createdAt);
                  return (
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center gap-2">
                        <Badge className={onboardingStatusBadgeClass[cleanup.status]}>{cleanup.label}</Badge>
                        <span className="text-gray-500">{cleanup.description}</span>
                      </div>
                      {onboardingRecord?.materials?.length ? (
                        <div className="grid grid-cols-1 gap-2">
                          {onboardingRecord.materials.map((material) => (
                            <div key={`${selectedIssuer.id}-${material.type}`} className="flex items-center justify-between rounded-lg border bg-white px-3 py-2">
                              <span className="text-gray-600">{material.label}</span>
                              <span className="font-medium text-gray-900">{material.fileName}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-4 text-gray-500">
                          当前仅完成快速注册，尚未补齐营业执照/企业证照、公司授权书、被授权人身份证正反面照。
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
          
          <DialogFooter>
            <div className="flex w-full flex-wrap justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline">
                  <Link href="/admin/assets?tab=initial-review">
                    <FolderSearch className="mr-1 h-4 w-4" />
                    资产中心
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/admin/compliance">
                    <Shield className="mr-1 h-4 w-4" />
                    合规数据中心
                  </Link>
                </Button>
              </div>
            {selectedIssuer?.approvalStatus === 'kyb_pending_review' && (
              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  onClick={() => {
                    setShowRejectModal(true);
                  }}
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  拒绝
                </Button>
                <Button 
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => handleApprove(selectedIssuer)}
                  disabled={processing}
                >
                  <CheckCircle className="h-4 w-4 mr-1" />
                  通过审核
                </Button>
              </div>
            )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Modal */}
      <Dialog open={showRejectModal} onOpenChange={setShowRejectModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>拒绝发行方认证</DialogTitle>
            <DialogDescription>
              确定要拒绝 {selectedIssuer?.companyName} 的KYB认证申请吗？
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reason">拒绝原因</Label>
              <textarea
                id="reason"
                className="w-full min-h-[100px] p-3 border rounded-lg text-sm"
                placeholder="请输入拒绝原因，以便发行方了解需要修正的问题"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
              <AlertCircle className="h-4 w-4 inline mr-1" />
              拒绝后，发行方将收到通知并可以重新提交认证材料。
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectModal(false)}>
              取消
            </Button>
            <Button 
              variant="destructive"
              onClick={handleReject}
              disabled={processing || !rejectReason.trim()}
            >
              确认拒绝
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
