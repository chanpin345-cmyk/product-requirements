'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getRedemptions } from '@/lib/mock-data';
import type { Redemption, RedemptionStatus } from '@/types';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ExternalLink,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const STATUS_CONFIG: Record<RedemptionStatus, { label: string; color: string; icon: React.ElementType }> = {
  pending_review: { label: '待审核', color: 'bg-amber-100 text-amber-800', icon: Clock },
  burning: { label: '代币销毁中', color: 'bg-blue-100 text-blue-800', icon: Clock },
  payout_pending: { label: '待支付', color: 'bg-purple-100 text-purple-800', icon: Clock },
  paying: { label: '支付处理中', color: 'bg-indigo-100 text-indigo-800', icon: Clock },
  completed: { label: '已完成', color: 'bg-emerald-100 text-emerald-800', icon: CheckCircle2 },
  burn_failed: { label: '销毁失败', color: 'bg-red-100 text-red-800', icon: XCircle },
  payout_failed: { label: '支付失败', color: 'bg-red-100 text-red-800', icon: XCircle },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-800', icon: XCircle },
  cancelled: { label: '已取消', color: 'bg-gray-100 text-gray-800', icon: XCircle },
};

export default function RedemptionsPage() {
  const { currentRole } = useDemoMode();
  const router = useRouter();
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    getRedemptions().then(setRedemptions);
  }, [currentRole]);

  const filteredRedemptions = statusFilter === 'all'
    ? redemptions
    : redemptions.filter(r => r.status === statusFilter);

  const totalAmount = filteredRedemptions.reduce((sum, r) => sum + r.grossAmount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">赎回记录</h1>
          <p className="text-sm text-muted-foreground mt-1">查看您的代币赎回历史和状态</p>
        </div>
        <Button variant="outline" onClick={() => router.push('/investor/portfolio')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          返回持仓
        </Button>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">总赎回笔数</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredRedemptions.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">总赎回金额</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalAmount.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">处理中</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {filteredRedemptions.filter(r => r.status !== 'completed').length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">已完成</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {filteredRedemptions.filter(r => r.status === 'completed').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 筛选 */}
      <div className="flex items-center gap-3">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="筛选状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="pending_review">待审核</SelectItem>
            <SelectItem value="burning">销毁中</SelectItem>
            <SelectItem value="payout_pending">待支付</SelectItem>
            <SelectItem value="paying">支付中</SelectItem>
            <SelectItem value="completed">已完成</SelectItem>
            <SelectItem value="rejected">已拒绝</SelectItem>
            <SelectItem value="cancelled">已取消</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 列表 */}
      <div className="space-y-3">
        {filteredRedemptions.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              暂无赎回记录
            </CardContent>
          </Card>
        ) : (
          filteredRedemptions.map(redemption => {
            const statusConfig = STATUS_CONFIG[redemption.status];
            const StatusIcon = statusConfig.icon;
            return (
              <Card
                key={redemption.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => router.push(`/investor/redemptions/${redemption.id}`)}
              >
                <CardContent className="py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="font-semibold truncate">{redemption.assetName}</h3>
                        <Badge className={statusConfig.color} variant="secondary">
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {statusConfig.label}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span>赎回份额: {redemption.shares.toLocaleString()}</span>
                        <span>NAV: ${redemption.nav.toFixed(4)}</span>
                        <span>总金额: ${redemption.grossAmount.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 ml-4">
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">{new Date(redemption.createdAt).toLocaleDateString('zh-CN')}</p>
                        <p className="text-xs text-muted-foreground">{redemption.id}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
