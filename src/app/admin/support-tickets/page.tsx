'use client';

import { useState, useMemo, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Headphones,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Search,
  Mail,
  MessageSquare,
  Trash2,
  FileText,
  ShieldCheck,
  Download,
  Eye,
} from 'lucide-react';
import {
  getAllTickets,
  updateTicketStatus,
  deleteTicket,
  resetTwoFactor,
  type SupportTicket,
  type SupportTicketStatus,
} from '@/lib/support-tickets';
import { useAuth } from '@/contexts/auth-context';

const STATUS_CONFIG: Record<SupportTicketStatus, { label: string; icon: typeof Clock; color: string; bg: string }> = {
  pending: { label: '待处理', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
  processed: { label: '已处理', icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200' },
};

const PRIORITY_CONFIG: Record<string, { label: string; color: string }> = {
  urgent: { label: '紧急', color: 'bg-red-100 text-red-700 border-red-200' },
  high: { label: '高', color: 'bg-orange-100 text-orange-700 border-orange-200' },
  normal: { label: '普通', color: 'bg-gray-100 text-gray-700 border-gray-200' },
  low: { label: '低', color: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const PORTAL_LABELS: Record<string, string> = {
  investor: '投资者',
  issuer: '发行方',
  intermediary: '中介机构',
  admin: '管理后台',
  unknown: '未知',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}分钟前`;
  if (diffHour < 24) return `${diffHour}小时前`;
  if (diffDay < 7) return `${diffDay}天前`;
  return date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export default function AdminSupportTicketsPage() {
  const { user } = useAuth();
  const adminName = user?.name || '管理员';
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ message: string } | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<{ fileName: string; dataUrl: string; fileType: string } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTickets(getAllTickets());
  }, []);

  const refreshTickets = () => {
    setTickets(getAllTickets());
  };

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      const matchSearch =
        !searchQuery ||
        t.ticketNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.contact.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = filterStatus === 'all' || t.status === filterStatus;
      const matchCategory = filterCategory === 'all' || t.category === filterCategory;
      return matchSearch && matchStatus && matchCategory;
    });
  }, [tickets, searchQuery, filterStatus, filterCategory]);

  const stats = useMemo(() => {
    return {
      total: tickets.length,
      pending: tickets.filter((t) => t.status === 'pending').length,
      processed: tickets.filter((t) => t.status === 'processed').length,
    };
  }, [tickets]);

  const showFeedback = (message: string) => {
    setActionFeedback({ message });
    setTimeout(() => setActionFeedback(null), 3000);
  };

  const handleOpenDetail = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
  };

  const handleStatusChange = (ticketId: string, status: SupportTicketStatus) => {
    const updated = updateTicketStatus(ticketId, status, adminName);
    if (updated) {
      setSelectedTicket(updated);
      refreshTickets();
      const labels: Record<string, string> = {
        pending: '已标记为待处理',
        processed: '已标记为已处理',
      };
      showFeedback(labels[status] || '状态已更新');
    }
  };

  const handleDelete = (ticketId: string) => {
    if (deleteTicket(ticketId)) {
      setSelectedTicket(null);
      refreshTickets();
      showFeedback('工单已删除');
    }
  };

  const handleResetTwoFactor = (ticketId: string) => {
    const updated = resetTwoFactor(ticketId, adminName);
    if (updated) {
      setSelectedTicket(updated);
      refreshTickets();
      showFeedback('已核验通过并关闭2FA');
    }
  };

  const isImageFile = (fileType: string, fileName: string) => {
    return fileType.startsWith('image/') || /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(fileName);
  };

  const handlePreview = (fileName: string, dataUrl: string, fileType: string) => {
    setPreviewAttachment({ fileName, dataUrl, fileType });
  };

  const handleDownload = (fileName: string, dataUrl?: string) => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!mounted) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Headphones className="h-6 w-6 text-blue-600" />
            客服工单
          </h1>
          <p className="text-gray-500 mt-1">查看和处理用户提交的客服工单，包括2FA验证恢复、账户问题等</p>
        </div>
        {stats.pending > 0 && (
          <Badge className="bg-amber-100 text-amber-700 gap-1">
            <Clock className="h-3 w-3" /> {stats.pending} 条待处理
          </Badge>
        )}
      </div>

      {actionFeedback && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-right">
          <CheckCircle2 className="h-5 w-5" />
          <span>{actionFeedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">全部工单</p>
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">待处理</p>
            <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">已处理</p>
            <p className="text-2xl font-bold text-emerald-600">{stats.processed}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              工单列表
            </CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="搜索工单号、内容、联系方式..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 w-full sm:w-64"
                />
              </div>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-9 rounded-md border border-gray-200 px-3 text-sm bg-white"
              >
                <option value="all">全部状态</option>
                <option value="pending">待处理</option>
                <option value="processed">已处理</option>
              </select>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="h-9 rounded-md border border-gray-200 px-3 text-sm bg-white"
              >
                <option value="all">全部类型</option>
                <option value="2fa_recovery">2FA验证恢复</option>
                <option value="account_issue">账户问题</option>
                <option value="transaction_issue">交易问题</option>
                <option value="other">其他问题</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredTickets.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <Headphones className="h-12 w-12 mx-auto mb-3 opacity-40" />
              <p>暂无匹配的工单</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredTickets.map((ticket) => {
                const statusCfg = STATUS_CONFIG[ticket.status];
                const priorityCfg = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.normal;
                const StatusIcon = statusCfg.icon;
                return (
                  <button
                    key={ticket.id}
                    onClick={() => handleOpenDetail(ticket)}
                    className="w-full text-left border rounded-lg p-4 hover:bg-gray-50 transition-colors group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-mono text-xs text-gray-500">{ticket.ticketNo}</span>
                          <Badge variant="outline" className={`text-xs ${priorityCfg.color}`}>
                            {priorityCfg.label}
                          </Badge>
                          <Badge variant="outline" className="text-xs text-gray-600">
                            {ticket.categoryLabel}
                          </Badge>
                          <Badge variant="outline" className="text-xs text-gray-500">
                            {PORTAL_LABELS[ticket.portal] || '未知'}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                          {ticket.subject}
                        </p>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-1">{ticket.description}</p>
                        <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                          <span className="flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {ticket.contact || '未提供'}
                          </span>
                          <span>{formatTime(ticket.createdAt)}</span>
                          {ticket.messages.length > 1 && (
                            <span className="flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" />
                              {ticket.messages.length}条消息
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs ${statusCfg.bg}`}>
                          <StatusIcon className={`h-3 w-3 ${statusCfg.color}`} />
                          <span className={statusCfg.color}>{statusCfg.label}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedTicket && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <DialogTitle className="text-lg">{selectedTicket.subject}</DialogTitle>
                </div>
                <DialogDescription className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono">{selectedTicket.ticketNo}</span>
                  <Badge variant="outline" className={`text-xs ${PRIORITY_CONFIG[selectedTicket.priority]?.color || ''}`}>
                    {PRIORITY_CONFIG[selectedTicket.priority]?.label || '普通'}
                  </Badge>
                  <Badge variant="outline" className="text-xs">{selectedTicket.categoryLabel}</Badge>
                  <Badge variant="outline" className="text-xs text-gray-500">
                    {PORTAL_LABELS[selectedTicket.portal] || '未知'}门户
                  </Badge>
                  <span className="text-gray-400">{formatTime(selectedTicket.createdAt)}</span>
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-2 gap-3 py-2 border-y">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">联系方式</p>
                  <p className="text-sm font-medium text-gray-900">{selectedTicket.contact || '未提供'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">账户邮箱</p>
                  <p className="text-sm font-medium text-gray-900">{selectedTicket.email || '未提供'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">提交时间</p>
                  <p className="text-sm font-medium text-gray-900">
                    {new Date(selectedTicket.createdAt).toLocaleString('zh-CN')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">处理人</p>
                  <p className="text-sm font-medium text-gray-900">{selectedTicket.handledBy || '尚未分配'}</p>
                </div>
              </div>

              <div className="py-3 border-y space-y-1.5">
                <p className="text-sm font-medium text-gray-700">问题描述</p>
                <p className="text-sm text-gray-600 whitespace-pre-wrap bg-gray-50 rounded-lg p-3 border">
                  {selectedTicket.description}
                </p>
              </div>

              {selectedTicket.materials && selectedTicket.materials.length > 0 && (
                <div className="py-3 border-y space-y-2">
                  <p className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                    <FileText className="h-4 w-4" />
                    身份核验材料
                    {selectedTicket.twoFactorReset && (
                      <Badge className="bg-emerald-100 text-emerald-700 text-xs ml-1">
                        <ShieldCheck className="h-3 w-3 mr-0.5" />
                        2FA已关闭
                      </Badge>
                    )}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedTicket.materials.map((mat) => {
                      const isImg = isImageFile(mat.attachment.fileType, mat.attachment.fileName);
                      const hasData = !!mat.attachment.dataUrl;
                      return (
                        <div
                          key={mat.id}
                          className="rounded-lg border p-2.5 bg-gray-50 space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            {isImg && hasData ? (
                              <img
                                src={mat.attachment.dataUrl}
                                alt={mat.attachment.fileName}
                                className="h-12 w-12 rounded object-cover border flex-shrink-0 cursor-pointer"
                                onClick={() => handlePreview(mat.attachment.fileName, mat.attachment.dataUrl!, mat.attachment.fileType)}
                              />
                            ) : (
                              <div className="flex h-12 w-12 items-center justify-center rounded bg-blue-100 flex-shrink-0">
                                <FileText className="h-5 w-5 text-blue-600" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-gray-500">{mat.typeLabel}</p>
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {mat.attachment.fileName}
                              </p>
                              <p className="text-xs text-gray-400">
                                {(mat.attachment.fileSize / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {isImg && hasData && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs flex-1"
                                onClick={() => handlePreview(mat.attachment.fileName, mat.attachment.dataUrl!, mat.attachment.fileType)}
                              >
                                <Eye className="h-3 w-3 mr-1" />
                                预览
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs flex-1"
                              disabled={!hasData}
                              onClick={() => handleDownload(mat.attachment.fileName, mat.attachment.dataUrl)}
                            >
                              <Download className="h-3 w-3 mr-1" />
                              下载
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-3 border-t">
                <div className="flex items-center gap-2 flex-wrap">
                  {selectedTicket.category === '2fa_recovery' && !selectedTicket.twoFactorReset && selectedTicket.status === 'pending' && (
                    <>
                      <Button
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        onClick={() => handleResetTwoFactor(selectedTicket.id)}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                        核验通过关闭2FA
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 border-red-200 hover:bg-red-50"
                        onClick={() => handleStatusChange(selectedTicket.id, 'processed')}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        驳回
                      </Button>
                    </>
                  )}
                  {selectedTicket.twoFactorReset && (
                    <Badge className="bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      已核验通过
                    </Badge>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-500 hover:text-red-600 hover:bg-red-50"
                  onClick={() => handleDelete(selectedTicket.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  删除
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!previewAttachment} onOpenChange={(open) => !open && setPreviewAttachment(null)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center justify-between gap-2 pr-6">
              <span className="truncate">{previewAttachment?.fileName}</span>
            </DialogTitle>
          </DialogHeader>
          {previewAttachment && (
            <div className="flex flex-col items-center gap-3 py-2">
              {previewAttachment.fileType.startsWith('image/') ? (
                <img
                  src={previewAttachment.dataUrl}
                  alt={previewAttachment.fileName}
                  className="max-w-full max-h-[60vh] object-contain rounded-lg border"
                />
              ) : (
                <iframe
                  src={previewAttachment.dataUrl}
                  title={previewAttachment.fileName}
                  className="w-full h-[60vh] rounded-lg border"
                />
              )}
              <Button
                size="sm"
                onClick={() => handleDownload(previewAttachment.fileName, previewAttachment.dataUrl)}
              >
                <Download className="h-4 w-4 mr-1.5" />
                下载文件
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
