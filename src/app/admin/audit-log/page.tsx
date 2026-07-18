'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Building2,
  Shield,
  FileText,
  Users,
  Download,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataPagination } from '@/components/common/data-pagination';

interface AuditLog {
  id: string;
  action: 'approve' | 'reject' | 'freeze' | 'unfreeze' | 'create' | 'update';
  category: 'kyc' | 'kyb' | 'intermediary' | 'asset' | 'issuer' | 'investor';
  target: string;
  operator: string;
  reason: string;
  timestamp: string;
}

const MOCK_LOGS: AuditLog[] = [
  { id: '1', action: 'approve', category: 'kyc', target: '张明 - Retail KYC', operator: '管理员A', reason: '材料齐全，信息核实无误', timestamp: '2025-01-15 14:30:22' },
  { id: '2', action: 'approve', category: 'kyb', target: '北京创新资本 - KYB', operator: '管理员A', reason: '企业注册信息核实通过', timestamp: '2025-01-15 11:20:15' },
  { id: '3', action: 'reject', category: 'kyc', target: '赵伟 - Accredited KYC', operator: '管理员B', reason: '收入证明材料不完整，需补充税单', timestamp: '2025-01-14 16:45:30' },
  { id: '4', action: 'approve', category: 'intermediary', target: '金诚律师事务所', operator: '管理员A', reason: '执业许可证和资质材料已核实', timestamp: '2025-01-14 10:15:00' },
  { id: '5', action: 'approve', category: 'asset', target: '华泰货币市场基金 I', operator: '管理员B', reason: '资产上线审核通过', timestamp: '2025-01-13 15:30:45' },
  { id: '6', action: 'freeze', category: 'investor', target: '赵伟 (3个白名单钱包)', operator: '管理员A', reason: '可疑交易行为，暂时冻结待调查', timestamp: '2025-01-12 09:00:00' },
  { id: '7', action: 'unfreeze', category: 'investor', target: '刘芳 (2个白名单钱包)', operator: '管理员B', reason: '调查完成，未发现违规行为', timestamp: '2025-01-11 14:20:30' },
  { id: '8', action: 'reject', category: 'intermediary', target: '未名审计有限公司', operator: '管理员A', reason: 'CPA执业证书编号无法在官方系统查到', timestamp: '2025-01-10 11:00:00' },
  { id: '9', action: 'approve', category: 'issuer', target: '中诚信资产管理有限公司', operator: '管理员B', reason: '企业资质和注册材料均已核实通过', timestamp: '2025-01-09 16:30:00' },
  { id: '10', action: 'create', category: 'asset', target: '招商地产股权通证', operator: '华泰资产管理', reason: '发行方提交新资产发行申请', timestamp: '2025-01-08 10:00:00' },
];

const ACTION_CONFIG = {
  approve: { label: '通过', icon: CheckCircle2, className: 'bg-green-100 text-green-700' },
  reject: { label: '拒绝', icon: XCircle, className: 'bg-red-100 text-red-700' },
  freeze: { label: '冻结', icon: Shield, className: 'bg-blue-100 text-blue-700' },
  unfreeze: { label: '解冻', icon: Shield, className: 'bg-cyan-100 text-cyan-700' },
  create: { label: '创建', icon: FileText, className: 'bg-purple-100 text-purple-700' },
  update: { label: '更新', icon: FileText, className: 'bg-amber-100 text-amber-700' },
};

const CATEGORY_CONFIG = {
  kyc: { label: 'KYC', icon: User },
  kyb: { label: 'KYB', icon: Building2 },
  intermediary: { label: '中介机构', icon: Shield },
  asset: { label: '资产中心', icon: FileText },
  issuer: { label: '发行方', icon: Building2 },
  investor: { label: '投资者', icon: Users },
};

export default function AuditLogPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const filteredLogs = MOCK_LOGS.filter(log => {
    if (categoryFilter !== 'all' && log.category !== categoryFilter) return false;
    if (actionFilter !== 'all' && log.action !== actionFilter) return false;
    if (searchQuery && !log.target.toLowerCase().includes(searchQuery.toLowerCase()) && !log.operator.includes(searchQuery)) return false;
    return true;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, actionFilter]);

  const paginatedLogs = useMemo(
    () => filteredLogs.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredLogs, currentPage],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">操作审计日志</h1>
        <p className="text-muted-foreground mt-1">所有审核操作的完整记录，方便追溯和审计</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="搜索目标、操作人..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="审核分类" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部分类</SelectItem>
                <SelectItem value="kyc">KYC</SelectItem>
                <SelectItem value="kyb">KYB</SelectItem>
                <SelectItem value="intermediary">中介机构</SelectItem>
                <SelectItem value="asset">资产中心</SelectItem>
                <SelectItem value="issuer">发行方</SelectItem>
                <SelectItem value="investor">投资者</SelectItem>
              </SelectContent>
            </Select>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="操作类型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部操作</SelectItem>
                <SelectItem value="approve">通过</SelectItem>
                <SelectItem value="reject">拒绝</SelectItem>
                <SelectItem value="freeze">冻结</SelectItem>
                <SelectItem value="unfreeze">解冻</SelectItem>
                <SelectItem value="create">创建</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" className="gap-1">
              <Download className="h-4 w-4" /> 导出
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Log Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>时间</TableHead>
                <TableHead>操作</TableHead>
                <TableHead>分类</TableHead>
                <TableHead>审核对象</TableHead>
                <TableHead>操作人</TableHead>
                <TableHead>原因/备注</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    暂无匹配的审计日志
                  </TableCell>
                </TableRow>
              ) : (
                paginatedLogs.map(log => {
                  const actionCfg = ACTION_CONFIG[log.action];
                  const catCfg = CATEGORY_CONFIG[log.category];
                  const ActionIcon = actionCfg.icon;
                  const CatIcon = catCfg.icon;
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                        <Clock className="h-3.5 w-3.5 inline mr-1" />
                        {log.timestamp}
                      </TableCell>
                      <TableCell>
                        <Badge className={actionCfg.className}>
                          <ActionIcon className="h-3 w-3 mr-1" />
                          {actionCfg.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm">
                          <CatIcon className="h-3.5 w-3.5 text-muted-foreground" />
                          {catCfg.label}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium max-w-[200px] truncate">{log.target}</TableCell>
                      <TableCell className="text-sm">{log.operator}</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-[250px] truncate">{log.reason}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          <DataPagination
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={filteredLogs.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>
    </div>
  );
}
