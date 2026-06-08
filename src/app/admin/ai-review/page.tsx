'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DataPagination } from '@/components/common/data-pagination';
import { Bot, AlertTriangle, CheckCircle, XCircle, Brain, Scan, ShieldCheck, Eye, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface AIReview {
  id: string;
  applicantName: string;
  type: 'kyc' | 'kyb';
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  flags: string[];
  aiRecommendation: 'approve' | 'review' | 'reject';
  aiConfidence: number;
  status: 'pending' | 'approved' | 'rejected';
}

const MOCK_REVIEWS: AIReview[] = [
  { id: 'ar1', applicantName: '张伟', type: 'kyc', riskScore: 12, riskLevel: 'low', flags: [], aiRecommendation: 'approve', aiConfidence: 96, status: 'pending' },
  { id: 'ar2', applicantName: '李明', type: 'kyc', riskScore: 45, riskLevel: 'medium', flags: ['证件照片模糊', '地址证明超过6个月'], aiRecommendation: 'review', aiConfidence: 72, status: 'pending' },
  { id: 'ar3', applicantName: '华信资产管理有限公司', type: 'kyb', riskScore: 78, riskLevel: 'high', flags: ['公司注册地与业务地不一致', 'UBO涉及多个离岸实体', '公司成立不足1年'], aiRecommendation: 'reject', aiConfidence: 85, status: 'pending' },
  { id: 'ar4', applicantName: '陈静', type: 'kyc', riskScore: 8, riskLevel: 'low', flags: [], aiRecommendation: 'approve', aiConfidence: 98, status: 'approved' },
  { id: 'ar5', applicantName: '赵磊', type: 'kyc', riskScore: 62, riskLevel: 'high', flags: ['身份证件与照片不匹配', '疑似使用伪造证件'], aiRecommendation: 'reject', aiConfidence: 91, status: 'pending' },
  { id: 'ar6', applicantName: '鼎盛基金管理有限公司', type: 'kyb', riskScore: 35, riskLevel: 'medium', flags: ['公司章程缺少部分签名页'], aiRecommendation: 'review', aiConfidence: 68, status: 'pending' },
];

const RISK_COLORS = { low: 'bg-green-100 text-green-700', medium: 'bg-amber-100 text-amber-700', high: 'bg-red-100 text-red-700' };
const REC_LABELS = { approve: { label: '建议通过', icon: CheckCircle, color: 'text-green-600' }, review: { label: '建议人工审核', icon: Eye, color: 'text-amber-600' }, reject: { label: '建议拒绝', icon: XCircle, color: 'text-red-600' } };

export default function AIReviewPage() {
  const PAGE_SIZE = 5;
  const [reviews, setReviews] = useState(MOCK_REVIEWS);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedReview, setSelectedReview] = useState<AIReview | null>(null);
  const [scanning, setScanning] = useState(false);

  const pendingReviews = useMemo(
    () => reviews.filter((review) => review.status === 'pending'),
    [reviews]
  );
  const [currentPage, setCurrentPage] = useState(1);
  const paginatedReviews = useMemo(
    () => pendingReviews.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [currentPage, pendingReviews]
  );

  const handleScan = () => {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      toast.success('AI扫描完成', {
        description: '已识别 2 个高风险申请，建议优先安排人工复核。',
      });
    }, 3000);
  };

  const updateReviewStatus = (review: AIReview, status: 'approved' | 'rejected') => {
    setReviews(prev => prev.map(item => item.id === review.id ? { ...item, status } : item));
    toast.success(status === 'approved' ? '审核已通过' : '审核已拒绝', {
      description: `${review.applicantName} 的申请已更新为${status === 'approved' ? '通过' : '拒绝'}状态。`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Bot className="h-6 w-6 text-primary" />智能审核助手</h1>
          <p className="text-muted-foreground mt-1">AI辅助合格投资者审核，自动标记高风险申请</p>
        </div>
        <Button className="gap-1" onClick={handleScan} disabled={scanning}>{scanning ? <><Loader2 className="h-4 w-4 animate-spin" />扫描中...</> : <><Scan className="h-4 w-4" />AI扫描</>}</Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Brain className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">待审核</p><p className="font-bold">{reviews.filter(r => r.status === 'pending').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500" /><div><p className="text-xs text-muted-foreground">AI建议通过</p><p className="font-bold">{reviews.filter(r => r.aiRecommendation === 'approve').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Eye className="h-5 w-5 text-amber-500" /><div><p className="text-xs text-muted-foreground">需人工审核</p><p className="font-bold">{reviews.filter(r => r.aiRecommendation === 'review').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-red-500" /><div><p className="text-xs text-muted-foreground">高风险</p><p className="font-bold">{reviews.filter(r => r.riskLevel === 'high').length}</p></div></div></CardContent></Card>
      </div>

      {/* Review List */}
      <Card>
        <CardHeader><CardTitle className="text-lg">审核队列</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full">
            <thead><tr className="border-b">
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">申请人</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">类型</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">风险评分</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">风险等级</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">标记项</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">AI建议</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">置信度</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">操作</th>
            </tr></thead>
            <tbody>
              {paginatedReviews.map(r => {
                const rec = REC_LABELS[r.aiRecommendation];
                const RecIcon = rec.icon;
                return (
                  <tr key={r.id} className="border-b hover:bg-muted/50">
                    <td className="py-3 text-sm font-medium">{r.applicantName}</td>
                    <td className="py-3 text-center"><Badge variant="outline" className="text-xs">{r.type.toUpperCase()}</Badge></td>
                    <td className="py-3 text-center text-sm">{r.riskScore}</td>
                    <td className="py-3 text-center"><Badge className={RISK_COLORS[r.riskLevel]}>{r.riskLevel === 'low' ? '低' : r.riskLevel === 'medium' ? '中' : '高'}</Badge></td>
                    <td className="py-3 text-center"><Badge variant="outline" className="text-xs">{r.flags.length} 项</Badge></td>
                    <td className="py-3 text-center"><span className={`flex items-center justify-center gap-1 text-sm ${rec.color}`}><RecIcon className="h-3 w-3" />{rec.label}</span></td>
                    <td className="py-3 text-center text-sm">{r.aiConfidence}%</td>
                    <td className="py-3 text-right flex gap-1 justify-end">
                      <Button size="sm" variant="outline" onClick={() => { setSelectedReview(r); setShowDetail(true); }}>详情</Button>
                      <Button size="sm" variant="outline" className="text-green-600" onClick={() => updateReviewStatus(r, 'approved')}>通过</Button>
                      <Button size="sm" variant="outline" className="text-red-600" onClick={() => updateReviewStatus(r, 'rejected')}>拒绝</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <DataPagination
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={pendingReviews.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>AI审核详情 - {selectedReview?.applicantName}</DialogTitle></DialogHeader>
          {selectedReview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-muted/50 rounded-lg"><p className="text-xs text-muted-foreground">风险评分</p><p className="text-xl font-bold">{selectedReview.riskScore}/100</p></div>
                <div className="p-3 bg-muted/50 rounded-lg"><p className="text-xs text-muted-foreground">AI置信度</p><p className="text-xl font-bold">{selectedReview.aiConfidence}%</p></div>
              </div>
              {selectedReview.flags.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-2">AI标记项</p>
                  <div className="space-y-1">
                    {selectedReview.flags.map((f, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-amber-50 rounded text-sm text-amber-700"><AlertTriangle className="h-3 w-3" />{f}</div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" className="text-green-600" onClick={() => { updateReviewStatus(selectedReview, 'approved'); setShowDetail(false); }}>通过</Button>
                <Button variant="outline" className="text-red-600" onClick={() => { updateReviewStatus(selectedReview, 'rejected'); setShowDetail(false); }}>拒绝</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
