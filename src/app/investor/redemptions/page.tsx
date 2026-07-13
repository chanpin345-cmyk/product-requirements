'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getRedemptions } from '@/lib/mock-data';
import type { Redemption, RedemptionStatus } from '@/types';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Filter,
  Eye,
  FileText,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import type { DocumentPreviewData } from '@/components/common/document-preview-dialog';

const STATUS_CONFIG: Record<RedemptionStatus, { label: string; color: string; icon: React.ElementType }> = {
  pending_review: { label: '待审核', color: 'bg-amber-100 text-amber-800', icon: Clock },
  burning: { label: '销毁中', color: 'bg-blue-100 text-blue-800', icon: Clock },
  payout_pending: { label: '待支付', color: 'bg-purple-100 text-purple-800', icon: Clock },
  paying: { label: '支付中', color: 'bg-indigo-100 text-indigo-800', icon: Clock },
  completed: { label: '已完成', color: 'bg-emerald-100 text-emerald-800', icon: CheckCircle2 },
  burn_failed: { label: '销毁失败', color: 'bg-red-100 text-red-800', icon: XCircle },
  payout_failed: { label: '支付失败', color: 'bg-red-100 text-red-800', icon: XCircle },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-800', icon: XCircle },
  cancelled: { label: '已取消', color: 'bg-gray-100 text-gray-800', icon: XCircle },
};

const CHAIN_NAMES: Record<string, string> = {
  ethereum: 'Ethereum',
  polygon: 'Polygon',
  bsc: 'BNB Chain',
  arbitrum: 'Arbitrum',
  optimism: 'Optimism',
  avalanche: 'Avalanche',
};

function formatCurrency(value: number) {
  return `$${value.toLocaleString()}`;
}

function formatNumber(value: number, decimals: number = 4) {
  return value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function formatDateTime(dateStr: string) {
  return new Date(dateStr).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const generateRedemptionHtml = (redeem: Redemption, type: 'confirmation' | 'payment') => {
  const isConfirmation = type === 'confirmation';
  const title = isConfirmation ? '赎回确认书' : '资金到账证明';
  const docId = isConfirmation
    ? `RED-${redeem.assetCode}-${redeem.id}`
    : `PAY-${redeem.assetCode}-${redeem.id}`;
  
  const content = isConfirmation
    ? `投资者 周悦宁 确认已完成 ${redeem.assetName}（${redeem.assetCode}）的赎回。本确认书依据链上交易结果生成，用于赎回确认与合规审计。`
    : `资金到账证明：已将 ${redeem.currency} ${redeem.netAmount.toLocaleString()}（扣除手续费 ${redeem.currency} ${redeem.fee.toFixed(2)} 后净额）通过 USDC 转入投资者钱包。本证明依据链上支付交易结果生成。`;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;background:#f1f5f9;padding:16px;display:flex;justify-content:center}
.page{width:210mm;min-height:297mm;background:#fff;padding:48px;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);position:relative;margin:0 auto}
.watermark{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);font-size:64px;font-weight:bold;color:rgba(0,0,0,0.03);pointer-events:none;white-space:nowrap}
.header{text-align:center;margin-bottom:28px;border-bottom:2px solid #1e293b;padding-bottom:14px}
.header h1{font-size:20px;font-weight:bold;color:#111827}
.header .doc-id{font-size:11px;color:#6b7280;margin-top:4px}
.content{font-size:13px;line-height:1.8;color:#374151}
.content p{margin-bottom:12px;text-align:justify}
.meta-table{width:100%;border-collapse:collapse;margin:18px 0;font-size:12px}
.meta-table td{padding:7px 10px;border:1px solid #e5e7eb}
.meta-table td:first-child{background:#f9fafb;width:28%;font-weight:600;color:#4b5563}
.signature-section{margin-top:40px;display:flex;justify-content:space-between;align-items:flex-end}
.signature-box{text-align:center}
.signature-box .label{font-size:12px;font-weight:600;color:#374151;margin-bottom:6px}
.signature-box .area{width:180px;height:72px;border:1px dashed #d1d5db;border-radius:6px;display:flex;align-items:center;justify-content:center;background:#f9fafb;padding:4px}
.footer-info{margin-top:28px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;display:flex;justify-content:space-between}
</style>
</head>
<body>
<div class="page">
<div class="watermark">CONFIDENTIAL</div>
<div class="header">
<h1>${title}</h1>
<div class="doc-id">文档编号：${docId}</div>
</div>
<div class="content">
<p>${content}</p>
<table class="meta-table">
<tr><td>项目</td><td>${redeem.assetName}（${redeem.assetCode}）</td></tr>
<tr><td>赎回份额</td><td>${redeem.shares.toLocaleString()} 份</td></tr>
<tr><td>赎回净值（NAV）</td><td>${redeem.nav}</td></tr>
<tr><td>总金额</td><td>${redeem.currency} ${redeem.grossAmount.toLocaleString()}</td></tr>
<tr><td>手续费</td><td>${redeem.currency} ${redeem.fee.toFixed(2)}</td></tr>
<tr><td>净到账金额</td><td>${redeem.currency} ${redeem.netAmount.toLocaleString()}</td></tr>
${isConfirmation ? `<tr><td>销毁交易哈希</td><td>${redeem.burnTxHash || '待确认'}</td></tr>` : `<tr><td>支付交易哈希</td><td>${redeem.payoutTxHash || '待确认'}</td></tr>`}
<tr><td>链</td><td>${CHAIN_NAMES[redeem.chainId] || redeem.chainId}</td></tr>
</table>
</div>
<div class="signature-section">
<div class="signature-box">
<div class="label">投资者签字</div>
<div class="area" style="font-size:13px;color:#6b7280;font-family:serif;">签字：周悦宁</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
签署人：周悦宁<br/>
签署时间：${formatDateTime(redeem.updatedAt)}
</div>
</div>
<div class="signature-box">
<div class="label">持牌机构盖章</div>
<div class="area" style="font-size:12px;color:#6b7280;">电子签章</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
星海证券（Starrysea Securities）<br/>
确认时间：${formatDateTime(redeem.updatedAt)}
</div>
</div>
</div>
<div class="footer-info">
<span>生成时间：${formatDateTime(redeem.updatedAt)}</span>
<span>文档编号：${docId}</span>
</div>
</div>
</body>
</html>`;
};

function buildRedemptionPreview(redeem: Redemption, type: 'confirmation' | 'payment'): DocumentPreviewData {
  const html = generateRedemptionHtml(redeem, type);
  const blob = new Blob([html], { type: 'text/html' });
  const previewUrl = URL.createObjectURL(blob);

  const isConfirmation = type === 'confirmation';
  const hashBase = `${redeem.id}-${type}-${redeem.updatedAt}`;
  const hash = 'Qm' + Array.from(hashBase).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 44).padEnd(44, '0');

  return {
    id: `${redeem.id}-${type}`,
    name: `${redeem.assetCode} ${isConfirmation ? '赎回确认书' : '资金到账证明'}`,
    typeLabel: isConfirmation ? '确认文件' : '证明文件',
    source: '星海证券（Starrysea Securities）',
    updatedAt: formatDateTime(redeem.updatedAt),
    status: 'approved',
    statusLabel: '已归档',
    previewUrl,
    hash,
  };
}

export default function RedemptionsPage() {
  const { currentRole } = useDemoMode();
  const router = useRouter();
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    getRedemptions().then(setRedemptions);
  }, [currentRole]);

  const filteredRedemptions = statusFilter === 'all'
    ? redemptions
    : redemptions.filter(r => r.status === statusFilter);

  const totalAmount = filteredRedemptions.reduce((sum, r) => sum + r.grossAmount, 0);

  const handleViewRedemption = (redeem: Redemption) => {
    router.push(`/investor/redemptions/${redeem.id}`);
  };

  const handleViewDocument = (redeem: Redemption, type: 'confirmation' | 'payment') => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const preview = buildRedemptionPreview(redeem, type);
    previewUrlRef.current = preview.previewUrl || null;
    setPreviewDoc(preview);
    setPreviewOpen(true);
  };

  return (
    <div className="space-y-6">
      <DocumentPreviewDialog
        open={previewOpen}
        onOpenChange={(open) => {
          setPreviewOpen(open);
          if (!open && previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
          }
        }}
        document={previewDoc}
        description="查看该文件的详细内容与历史版本。"
      />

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

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>资产</TableHead>
                <TableHead className="text-right">金额</TableHead>
                <TableHead className="text-right">份额</TableHead>
                <TableHead className="text-right">价格</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>日期</TableHead>
                <TableHead>交易哈希</TableHead>
                <TableHead>协议文件</TableHead>
                <TableHead className="w-16">详情</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRedemptions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    暂无赎回记录
                  </TableCell>
                </TableRow>
              ) : (
                filteredRedemptions.map(redemption => {
                  const statusConfig = STATUS_CONFIG[redemption.status];
                  const StatusIcon = statusConfig.icon;
                  const isCompleted = redemption.status === 'completed';

                  return (
                    <TableRow
                      key={redemption.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewRedemption(redemption)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 bg-purple-100 rounded-lg flex items-center justify-center text-purple-700 font-bold text-xs">
                            {redemption.assetCode.substring(0, 2)}
                          </div>
                          <div>
                            <p className="font-medium">{redemption.assetCode}</p>
                            <p className="text-xs text-muted-foreground">{redemption.assetName}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium text-purple-600">
                        -{formatCurrency(redemption.netAmount)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatNumber(redemption.shares, 4)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {formatCurrency(redemption.nav)}
                      </TableCell>
                      <TableCell>
                        <Badge className={statusConfig.color}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {statusConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDateTime(redemption.createdAt)}
                      </TableCell>
                      <TableCell>
                        {redemption.burnTxHash ? (
                          <span className="font-mono text-xs text-primary cursor-pointer hover:underline">
                            {redemption.burnTxHash.substring(0, 6)}...{redemption.burnTxHash.substring(redemption.burnTxHash.length - 4)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1"
                            onClick={(event) => {
                              event.stopPropagation();
                              if (isCompleted) {
                                handleViewDocument(redemption, 'confirmation');
                              }
                            }}
                            disabled={!isCompleted}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            赎回确认书
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1"
                            onClick={(event) => {
                              event.stopPropagation();
                              if (isCompleted) {
                                handleViewDocument(redemption, 'payment');
                              }
                            }}
                            disabled={!isCompleted}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            资金到账证明
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
