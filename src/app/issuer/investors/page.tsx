'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Search,
  Filter,
  Download,
  User,
  Trophy,
  Building2,
  Clock,
  Eye,
  AlertTriangle,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Snowflake,
  Flame,
  Wallet,
  ExternalLink,
  FileText,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Separator } from '@/components/ui/separator';
import { getSubscriptionAgreementRecords, type SubscriptionAgreementRecord } from '@/lib/subscription-agreements';
import {
  AgreementDetailDialog,
  EvidenceFileDetailDialog,
  type AgreementDetailMode,
  type EvidenceFileLike,
} from '@/components/common/rwa-detail-dialogs';
import { DOCUMENT_CENTER_ITEMS } from '@/lib/rwa-ops-data';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

// Mock investor data
interface WhitelistWallet {
  address: string;
  chain: string;
  rwaAsset: string;
  rwaAssetId: string;
  status: 'active' | 'frozen';
  balance: number;
}

interface Investor {
  id: string;
  name: string;
  email: string;
  investorType: 'retail' | 'accredited' | 'institutional';
  kycStatus: 'pending' | 'verified' | 'rejected';
  frozen: boolean;
  totalInvestment: number;
  transactions: number;
  lastActivity: string;
  companyName?: string;
  walletCount: number;
  whitelistWallets: WhitelistWallet[];
  registeredAt: string;
  phone?: string;
  country?: string;
  kycExpiryDate?: string;
  kybExpiryDate?: string;
  riskAssessmentExpiryDate?: string;
  riskAssessmentStatus?: 'not_started' | 'completed' | 'expired';
}

const mockInvestors: Investor[] = [
  {
    id: '1',
    name: '张明',
    email: 'zhangming@example.com',
    investorType: 'retail',
    kycStatus: 'verified',
    frozen: false,
    totalInvestment: 25000,
    transactions: 12,
    lastActivity: '2024-03-15',
    walletCount: 2,
    registeredAt: '2024-01-15',
    phone: '+86 138****6789',
    country: '中国香港',
    kycExpiryDate: '2026-01-15',
    riskAssessmentExpiryDate: '2026-01-15',
    riskAssessmentStatus: 'completed',
    whitelistWallets: [
      { address: '0x71C7...976F', chain: 'Ethereum', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 15000 },
      { address: '0x8B2a...3d4E', chain: 'Polygon', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 10000 },
    ],
  },
  {
    id: '2',
    name: '李华',
    email: 'lihua@example.com',
    investorType: 'retail',
    kycStatus: 'pending',
    frozen: false,
    totalInvestment: 5000,
    transactions: 3,
    lastActivity: '2024-03-14',
    walletCount: 1,
    registeredAt: '2024-02-20',
    phone: '+86 139****1234',
    country: '中国内地',
    whitelistWallets: [
      { address: '0x3Df5...8aB2', chain: 'Ethereum', rwaAsset: '亚太投资级债券基金', rwaAssetId: '2', status: 'active', balance: 5000 },
    ],
  },
  {
    id: '3',
    name: '王强',
    email: 'wangqiang@example.com',
    investorType: 'accredited',
    kycStatus: 'verified',
    frozen: false,
    totalInvestment: 150000,
    transactions: 45,
    lastActivity: '2024-03-15',
    walletCount: 3,
    registeredAt: '2023-11-20',
    phone: '+852 9876****',
    country: '中国香港',
    whitelistWallets: [
      { address: '0x1234...5678', chain: 'Ethereum', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 80000 },
      { address: '0xAbCd...Ef01', chain: 'Polygon', rwaAsset: '亚太投资级债券基金', rwaAssetId: '2', status: 'active', balance: 45000 },
      { address: '0x5678...9Abc', chain: 'Arbitrum', rwaAsset: '标普500指数ETF', rwaAssetId: '3', status: 'active', balance: 25000 },
    ],
  },
  {
    id: '4',
    name: '陈静',
    email: 'chenjing@example.com',
    investorType: 'accredited',
    kycStatus: 'pending',
    frozen: false,
    totalInvestment: 20000,
    transactions: 5,
    lastActivity: '2024-03-13',
    walletCount: 1,
    registeredAt: '2024-02-28',
    phone: '+65 8765****',
    country: '新加坡',
    whitelistWallets: [
      { address: '0xDef0...2345', chain: 'Ethereum', rwaAsset: '亚太投资级债券基金', rwaAssetId: '2', status: 'active', balance: 20000 },
    ],
  },
  {
    id: '5',
    name: '赵伟',
    email: 'zhaowei@example.com',
    investorType: 'accredited',
    kycStatus: 'rejected',
    frozen: true,
    totalInvestment: 0,
    transactions: 0,
    lastActivity: '2024-03-10',
    walletCount: 2,
    registeredAt: '2024-02-10',
    phone: '+1 555****',
    country: '美国',
    whitelistWallets: [
      { address: '0x9aBc...dEf1', chain: 'Ethereum', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'frozen', balance: 0 },
      { address: '0x4567...89Ab', chain: 'Polygon', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'frozen', balance: 0 },
    ],
  },
  {
    id: '6',
    name: '北京创新资本',
    email: 'contact@bjcapital.com',
    investorType: 'institutional',
    kycStatus: 'verified',
    frozen: false,
    totalInvestment: 5000000,
    transactions: 120,
    lastActivity: '2024-03-15',
    companyName: '北京创新资本管理有限公司',
    walletCount: 5,
    registeredAt: '2023-06-15',
    country: '中国内地',
    whitelistWallets: [
      { address: '0xabcd...efgh', chain: 'Ethereum', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 2000000 },
      { address: '0x1111...2222', chain: 'Polygon', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 1500000 },
      { address: '0x3333...4444', chain: 'Arbitrum', rwaAsset: '亚太投资级债券基金', rwaAssetId: '2', status: 'active', balance: 800000 },
      { address: '0x5555...6666', chain: 'Ethereum', rwaAsset: '标普500指数ETF', rwaAssetId: '3', status: 'active', balance: 500000 },
      { address: '0x7777...8888', chain: 'Optimism', rwaAsset: '绿色能源基础设施基金', rwaAssetId: '4', status: 'active', balance: 200000 },
    ],
  },
  {
    id: '7',
    name: '上海元禾投资',
    email: 'info@yuanhefund.com',
    investorType: 'institutional',
    kycStatus: 'pending',
    frozen: false,
    totalInvestment: 500000,
    transactions: 8,
    lastActivity: '2024-03-12',
    companyName: '上海元禾股权投资基金',
    walletCount: 2,
    registeredAt: '2024-02-20',
    country: '中国内地',
    whitelistWallets: [
      { address: '0xaaaa...bbbb', chain: 'Ethereum', rwaAsset: '亚太投资级债券基金', rwaAssetId: '2', status: 'active', balance: 300000 },
      { address: '0xcccc...dddd', chain: 'Polygon', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 200000 },
    ],
  },
  {
    id: '8',
    name: '深圳鹏华基金',
    email: 'phfund@phfund.com',
    investorType: 'institutional',
    kycStatus: 'verified',
    frozen: false,
    totalInvestment: 12000000,
    transactions: 356,
    lastActivity: '2024-03-15',
    companyName: '深圳市鹏华基金管理有限公司',
    walletCount: 8,
    registeredAt: '2023-04-01',
    country: '中国内地',
    whitelistWallets: [
      { address: '0x9999...0000', chain: 'Ethereum', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 5000000 },
      { address: '0xeeee...ffff', chain: 'Polygon', rwaAsset: '全球美元货币市场基金', rwaAssetId: '1', status: 'active', balance: 2000000 },
      { address: '0x1a2b...3c4d', chain: 'Arbitrum', rwaAsset: '亚太投资级债券基金', rwaAssetId: '2', status: 'active', balance: 1500000 },
      { address: '0x5e6f...7g8h', chain: 'Ethereum', rwaAsset: '标普500指数ETF', rwaAssetId: '3', status: 'active', balance: 2000000 },
      { address: '0x9i0j...1k2l', chain: 'Optimism', rwaAsset: '绿色能源基础设施基金', rwaAssetId: '4', status: 'active', balance: 800000 },
      { address: '0x3m4n...5o6p', chain: 'Polygon', rwaAsset: '科技创新股权基金', rwaAssetId: '5', status: 'active', balance: 400000 },
      { address: '0x7q8r...9s0t', chain: 'Ethereum', rwaAsset: '科技创新股权基金', rwaAssetId: '5', status: 'active', balance: 200000 },
      { address: '0x1u2v...3w4x', chain: 'Arbitrum', rwaAsset: '绿色能源基础设施基金', rwaAssetId: '4', status: 'active', balance: 100000 },
    ],
  },
];

const typeConfig = {
  retail: {
    label: '普通投资者',
    icon: User,
    color: 'gray',
    bg: 'bg-gray-100',
    text: 'text-gray-600',
  },
  accredited: {
    label: '合格投资者',
    icon: Trophy,
    color: 'amber',
    bg: 'bg-amber-100',
    text: 'text-amber-600',
  },
  institutional: {
    label: '机构投资者',
    icon: Building2,
    color: 'blue',
    bg: 'bg-blue-100',
    text: 'text-blue-600',
  },
};

const statusConfig = {
  verified: {
    label: '已认证',
    icon: CheckCircle2,
    color: 'green',
    bg: 'bg-green-100',
    text: 'text-green-600',
  },
  pending: {
    label: '待审核',
    icon: Clock,
    color: 'amber',
    bg: 'bg-amber-100',
    text: 'text-amber-600',
  },
  rejected: {
    label: '已拒绝',
    icon: XCircle,
    color: 'red',
    bg: 'bg-red-100',
    text: 'text-red-600',
  },
};

const DEMO_TODAY = new Date('2026-05-30T00:00:00');
const EXPIRY_WARNING_AT = new Date('2026-06-29T00:00:00');

function getExpiryMeta(date?: string, expiredText = '已过期') {
  if (!date) return null;
  const expiry = new Date(`${date}T00:00:00`);
  const expired = expiry < DEMO_TODAY;
  const expiring = !expired && expiry < EXPIRY_WARNING_AT;
  return {
    className: expired ? 'text-red-500 font-medium' : expiring ? 'text-amber-500' : 'text-gray-400',
    suffix: expired ? ` (${expiredText})` : expiring ? ' (即将过期)' : '',
  };
}

// Investor List Component (shared across tabs)
function InvestorList({ investors, typeConfig, statusConfig, setInvestors }: {
  investors: Investor[];
  typeConfig: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string; bg: string; text: string }>;
  statusConfig: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string; bg: string; text: string }>;
  setInvestors: React.Dispatch<React.SetStateAction<Investor[]>>;
}) {
  const [detailInvestor, setDetailInvestor] = useState<Investor | null>(null);
  const [freezeDialog, setFreezeDialog] = useState<{ open: boolean; investor: Investor | null; action: 'freeze' | 'unfreeze' }>({ open: false, investor: null, action: 'freeze' });
  const [selectedAgreement, setSelectedAgreement] = useState<{ record: SubscriptionAgreementRecord; mode: AgreementDetailMode } | null>(null);
  const [selectedEvidenceFile, setSelectedEvidenceFile] = useState<EvidenceFileLike | null>(null);
  const allAgreementRecords = getSubscriptionAgreementRecords();
  const kycExpiryMeta = detailInvestor ? getExpiryMeta(detailInvestor.kycExpiryDate) : null;
  const kybExpiryMeta = detailInvestor ? getExpiryMeta(detailInvestor.kybExpiryDate) : null;
  const riskExpiryMeta = detailInvestor ? getExpiryMeta(detailInvestor.riskAssessmentExpiryDate, '需重新测评') : null;

  const getInvestorAgreementRecords = (investor: Investor) => {
    const investorName = investor.name.trim().toLowerCase();
    const investorEmailPrefix = investor.email.split('@')[0]?.trim().toLowerCase();
    return allAgreementRecords.filter((record) => {
      const recordName = record.investorName.trim().toLowerCase();
      return recordName === investorName || recordName === investorEmailPrefix;
    });
  };

  const getInvestorDocumentFiles = (investor: Investor) => {
    const investorName = investor.name.trim().toLowerCase();
    const investorEmailPrefix = investor.email.split('@')[0]?.trim().toLowerCase();
    return DOCUMENT_CENTER_ITEMS.filter((item) => {
      if (item.ownerRole !== 'investor' || item.category === '投资者协议') return false;
      const owner = item.owner.trim().toLowerCase();
      return owner === investorName || owner === investorEmailPrefix;
    });
  };

  const handleWalletFreeze = (investor: Investor, walletIdx: number, action: 'freeze' | 'unfreeze') => {
    setInvestors(prev => prev.map(i => {
      if (i.id !== investor.id) return i;
      const newWallets = [...i.whitelistWallets];
      newWallets[walletIdx] = { ...newWallets[walletIdx], status: action === 'freeze' ? 'frozen' as const : 'active' as const };
      return { ...i, whitelistWallets: newWallets, frozen: newWallets.every(w => w.status === 'frozen') };
    }));
    // Also update detailInvestor if it's the same investor
    setDetailInvestor(prev => {
      if (!prev || prev.id !== investor.id) return prev;
      const newWallets = [...prev.whitelistWallets];
      newWallets[walletIdx] = { ...newWallets[walletIdx], status: action === 'freeze' ? 'frozen' as const : 'active' as const };
      return { ...prev, whitelistWallets: newWallets, frozen: newWallets.every(w => w.status === 'frozen') };
    });
    toast.success(action === 'freeze' ? '钱包已冻结' : '钱包已解冻', {
      description: `${investor.name} 的白名单钱包状态已更新。`,
    });
  };

  const handleFreezeConfirm = () => {
    if (!freezeDialog.investor) return;
    const frozen = freezeDialog.action === 'freeze';
    setInvestors(prev => prev.map(i => i.id === freezeDialog.investor!.id ? {
      ...i,
      frozen,
      whitelistWallets: i.whitelistWallets.map(w => ({ ...w, status: frozen ? 'frozen' as const : 'active' as const }))
    } : i));
    toast.success(frozen ? '投资者已冻结' : '投资者已解冻', {
      description: `${freezeDialog.investor.name} 的投资者状态和关联白名单钱包已同步更新。`,
    });
    setFreezeDialog({ open: false, investor: null, action: 'freeze' });
  };

  return (
    <>
      <Card>
        <CardContent className="p-0">
          <div className="divide-y">
            {investors.map((investor) => {
              const type = typeConfig[investor.investorType];
              const status = statusConfig[investor.kycStatus];
              const TypeIcon = type.icon;
              const StatusIcon = status.icon;

              return (
                <div
                  key={investor.id}
                  className="p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`h-12 w-12 rounded-full flex items-center justify-center ${type.bg}`}>
                        <TypeIcon className={`h-6 w-6 ${type.text}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900">{investor.name}</p>
                          <Badge className={`${type.bg} ${type.text} text-xs`}>
                            {type.label}
                          </Badge>
                          <Badge className={`${status.bg} ${status.text} text-xs`}>
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {status.label}
                          </Badge>
                          {investor.frozen && (
                            <Badge className="bg-red-100 text-red-700 text-xs">
                              <Snowflake className="h-3 w-3 mr-1" />
                              已冻结
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-500">{investor.email}</p>
                        {investor.companyName && (
                          <p className="text-xs text-gray-400 mt-0.5">{investor.companyName}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">
                          白名单钱包: {investor.walletCount} 个
                          {investor.frozen && ' (全部已冻结)'}
                        </p>
                      </div>
                    </div>

                    <div className="hidden md:flex items-center gap-8">
                      <div className="text-right">
                        <p className="text-sm text-gray-500">总投资额</p>
                        <p className="font-semibold text-gray-900">
                          ${investor.totalInvestment.toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-500">交易次数</p>
                        <p className="font-semibold text-gray-900">{investor.transactions}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-500">最后活动</p>
                        <p className="text-sm text-gray-600">{investor.lastActivity}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="ghost" className="gap-1" onClick={() => setDetailInvestor(investor)}>
                        <Eye className="h-4 w-4" />
                        详情
                      </Button>
                      {investor.frozen ? (
                        <Button size="sm" variant="outline" className="gap-1 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => {
                          setFreezeDialog({ open: true, investor, action: 'unfreeze' });
                        }}>
                          <Flame className="h-4 w-4" />
                          解冻
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" className="gap-1 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => {
                          setFreezeDialog({ open: true, investor, action: 'freeze' });
                        }}>
                          <Snowflake className="h-4 w-4" />
                          冻结
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex md:hidden items-center gap-4 mt-3 pl-16">
                    <span className="text-sm">
                      <span className="text-gray-500">投资:</span>{' '}
                      <span className="font-medium">${investor.totalInvestment.toLocaleString()}</span>
                    </span>
                    <span className="text-sm">
                      <span className="text-gray-500">交易:</span>{' '}
                      <span className="font-medium">{investor.transactions}</span>
                    </span>
                  </div>
                </div>
              );
            })}
            {investors.length === 0 && (
              <div className="p-8 text-center text-gray-500">
                未找到匹配的投资者
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!detailInvestor} onOpenChange={(open) => { if (!open) setDetailInvestor(null); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>投资者详情</DialogTitle>
            <DialogDescription>查看投资者完整信息及白名单钱包持仓</DialogDescription>
          </DialogHeader>
          {detailInvestor && (
            <div className="space-y-6">
              {/* Basic Info */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3">基本信息</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-400">姓名/公司名</p>
                    <p className="font-medium">{detailInvestor.name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">邮箱</p>
                    <p className="font-medium">{detailInvestor.email}</p>
                  </div>
                  {detailInvestor.phone && (
                    <div>
                      <p className="text-xs text-gray-400">电话</p>
                      <p className="font-medium">{detailInvestor.phone}</p>
                    </div>
                  )}
                  {detailInvestor.country && (
                    <div>
                      <p className="text-xs text-gray-400">国家/地区</p>
                      <p className="font-medium">{detailInvestor.country}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-gray-400">投资者类型</p>
                    <Badge className={`${typeConfig[detailInvestor.investorType].bg} ${typeConfig[detailInvestor.investorType].text}`}>
                      {typeConfig[detailInvestor.investorType].label}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">KYC 状态</p>
                    <Badge className={`${statusConfig[detailInvestor.kycStatus].bg} ${statusConfig[detailInvestor.kycStatus].text}`}>
                      {statusConfig[detailInvestor.kycStatus].label}
                    </Badge>
                    {detailInvestor.kycExpiryDate && kycExpiryMeta && (
                      <p className={`text-xs mt-1 ${kycExpiryMeta.className}`}>
                        有效期至 {detailInvestor.kycExpiryDate}
                        {kycExpiryMeta.suffix}
                      </p>
                    )}
                    {detailInvestor.kybExpiryDate && kybExpiryMeta && (
                      <p className={`text-xs mt-1 ${kybExpiryMeta.className}`}>
                        KYB有效期至 {detailInvestor.kybExpiryDate}
                        {kybExpiryMeta.suffix}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">风险测评状态</p>
                    <Badge className={detailInvestor.riskAssessmentStatus === 'completed' ? 'bg-green-100 text-green-700' : detailInvestor.riskAssessmentStatus === 'expired' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}>
                      {detailInvestor.riskAssessmentStatus === 'completed' ? '已完成' : detailInvestor.riskAssessmentStatus === 'expired' ? '已过期' : '未测评'}
                    </Badge>
                    {detailInvestor.riskAssessmentExpiryDate && riskExpiryMeta && (
                      <p className={`text-xs mt-1 ${riskExpiryMeta.className}`}>
                        有效期至 {detailInvestor.riskAssessmentExpiryDate}
                        {riskExpiryMeta.suffix}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">注册时间</p>
                    <p className="font-medium">{detailInvestor.registeredAt}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">最后活动</p>
                    <p className="font-medium">{detailInvestor.lastActivity}</p>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Investment Stats */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3">投资统计</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-blue-50 p-3 rounded-lg">
                    <p className="text-xs text-blue-600">总投资额</p>
                    <p className="text-lg font-bold text-blue-700">${detailInvestor.totalInvestment.toLocaleString()}</p>
                  </div>
                  <div className="bg-indigo-50 p-3 rounded-lg">
                    <p className="text-xs text-indigo-600">交易次数</p>
                    <p className="text-lg font-bold text-indigo-700">{detailInvestor.transactions}</p>
                  </div>
                  <div className="bg-emerald-50 p-3 rounded-lg">
                    <p className="text-xs text-emerald-600">白名单钱包</p>
                    <p className="text-lg font-bold text-emerald-700">{detailInvestor.walletCount} 个</p>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Whitelist Wallets */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3">白名单钱包 & RWA 持仓</h4>
                {detailInvestor.whitelistWallets.length > 0 ? (
                  <div className="space-y-3">
                    {detailInvestor.whitelistWallets.map((wallet, idx) => (
                      <div key={idx} className={`p-4 rounded-lg border ${wallet.status === 'frozen' ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-white'}`}>
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Wallet className="h-4 w-4 text-gray-500" />
                              <span className="font-mono text-sm font-medium">{wallet.address}</span>
                              <Badge variant="outline" className="text-xs">{wallet.chain}</Badge>
                              {wallet.status === 'frozen' && (
                                <Badge className="bg-red-100 text-red-700 text-xs">
                                  <Snowflake className="h-3 w-3 mr-1" />已冻结
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-gray-600">
                              <ExternalLink className="h-3 w-3 inline mr-1" />
                              RWA 资产: <span className="font-medium">{wallet.rwaAsset}</span>
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-gray-400">持仓金额</p>
                            <p className="font-semibold">${wallet.balance.toLocaleString()}</p>
                          </div>
                          <div className="flex items-center gap-1 ml-2">
                            {wallet.status === 'frozen' ? (
                              <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={(e) => { e.stopPropagation(); handleWalletFreeze(detailInvestor, idx, 'unfreeze'); }}>
                                <Flame className="h-3 w-3" />解冻钱包
                              </Button>
                            ) : (
                              <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={(e) => { e.stopPropagation(); handleWalletFreeze(detailInvestor, idx, 'freeze'); }}>
                                <Snowflake className="h-3 w-3" />冻结钱包
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">暂无白名单钱包</p>
                )}
              </div>

              <Separator />

              {/* Compliance Documents */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3">认证资料与测评文件</h4>
                <div className="space-y-3">
                  {getInvestorDocumentFiles(detailInvestor).map((item) => (
                    <div key={item.id} className="rounded-lg border bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-gray-900">{item.title}</p>
                            <Badge variant="outline">{item.category}</Badge>
                            <Badge className={item.status === '已通过' ? 'bg-emerald-100 text-emerald-700' : item.status === '待审核' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700'}>
                              {item.status}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-gray-500">{item.asset} · {item.updatedAt}</p>
                          {item.description && <p className="mt-2 text-sm text-gray-600">{item.description}</p>}
                        </div>
                      </div>
                      <div className="mt-3 grid gap-2 md:grid-cols-2">
                        {(item.fileList || []).map((file) => (
                          <div key={`${item.id}-${file.name}`} className="flex items-center justify-between gap-2 rounded-lg border bg-slate-50 p-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-gray-900">{file.name}</p>
                              <p className="text-xs text-gray-500">{file.type} · {file.uploadedAt}</p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedEvidenceFile({
                                id: `${item.id}-${file.name}`,
                                name: file.name,
                                category: file.type,
                                owner: item.owner,
                                uploadedAt: file.uploadedAt,
                                status: file.status,
                                note: file.note,
                                sourcePlatform: '发行方后台投资者管理',
                                relatedAsset: item.asset,
                              })}
                            >
                              查看
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {getInvestorDocumentFiles(detailInvestor).length === 0 && (
                    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">
                      该投资者暂无可查看的认证资料或测评文件
                    </div>
                  )}
                </div>
              </div>

              <Separator />

	              {/* Subscription Agreements */}
	              <div>
	                <h4 className="text-sm font-semibold text-gray-500 mb-3">认购记录、认购协议与份额协议书</h4>
	                <div className="space-y-3">
	                  {getInvestorAgreementRecords(detailInvestor).map((record, index) => (
	                    <div key={record.id} className="rounded-lg border bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-gray-900">{record.assetName}</p>
                            <Badge variant="outline">{record.assetCode}</Badge>
                            <Badge className="bg-indigo-100 text-indigo-700">第 {index + 1} 笔</Badge>
                          </div>
                          <p className="mt-1 text-xs text-gray-500">投资者：{record.investorName} · 钱包：{record.walletAddress}</p>
                          <p className="mt-1 text-xs text-gray-500">完成时间：{record.completedAt}</p>
                          <p className="mt-1 text-xs text-gray-500">认购编号：{record.subscriptionId} · 认购协议：{record.preAgreementId} · 份额协议：{record.shareAgreementId}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">${record.amount.toLocaleString()}</p>
                          <p className="text-xs text-gray-500">{record.shares.toFixed(4)} {record.assetCode}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => setSelectedAgreement({ record, mode: 'preAgreement' })}>
                          <FileText className="h-3.5 w-3.5" />
                          查看认购协议
                        </Button>
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => setSelectedAgreement({ record, mode: 'shareAgreement' })}>
                          <FileText className="h-3.5 w-3.5" />
                          查看份额协议书
                        </Button>
	                      </div>
	                    </div>
	                  ))}
                    {getInvestorAgreementRecords(detailInvestor).length === 0 && (
                      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">
                        该投资者在当前演示数据中暂无认购记录或份额协议书
                      </div>
                    )}
	                </div>
	              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AgreementDetailDialog
        open={!!selectedAgreement}
        onOpenChange={(open) => { if (!open) setSelectedAgreement(null); }}
        record={selectedAgreement?.record || null}
        mode={selectedAgreement?.mode || 'combined'}
        description="发行方后台可查看投资者在本 RWA 项目下的认购协议、份额协议书和链上支付凭证。"
      />
      <EvidenceFileDetailDialog
        open={!!selectedEvidenceFile}
        onOpenChange={(open) => { if (!open) setSelectedEvidenceFile(null); }}
        file={selectedEvidenceFile}
      />

      {/* Freeze/Unfreeze Confirmation Dialog */}
      <Dialog open={freezeDialog.open} onOpenChange={(open) => { if (!open) setFreezeDialog({ open: false, investor: null, action: 'freeze' }); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{freezeDialog.action === 'freeze' ? '冻结投资者' : '解冻投资者'}</DialogTitle>
            <DialogDescription>
              {freezeDialog.action === 'freeze'
                ? `确定要冻结投资者 ${freezeDialog.investor?.name} 吗？`
                : `确定要解冻投资者 ${freezeDialog.investor?.name} 吗？`}
            </DialogDescription>
          </DialogHeader>
          {freezeDialog.action === 'freeze' && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
              <div className="text-sm text-amber-700">
                <p className="font-medium">冻结影响提示</p>
                <p className="mt-1">冻结后会同步冻结该投资者在您发行的所有 RWA 资产中的白名单钱包。该投资者将无法通过任何钱包进行申购、赎回等操作。</p>
                <p className="mt-2">受影响钱包数量：<span className="font-bold">{freezeDialog.investor?.whitelistWallets.length || 0} 个</span></p>
              </div>
            </div>
          )}
          {freezeDialog.action === 'unfreeze' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
              <Flame className="h-5 w-5 text-green-500 mt-0.5 shrink-0" />
              <div className="text-sm text-green-700">
                <p className="font-medium">解冻影响提示</p>
                <p className="mt-1">解冻后会同步解冻该投资者名下的所有白名单钱包。该投资者将恢复正常的申购、赎回等操作权限。</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setFreezeDialog({ open: false, investor: null, action: 'freeze' })}>
              取消
            </Button>
            <Button
              variant={freezeDialog.action === 'freeze' ? 'destructive' : 'default'}
              onClick={handleFreezeConfirm}
            >
              {freezeDialog.action === 'freeze' ? '确认冻结' : '确认解冻'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function IssuerInvestorsPage() {
  const pathname = usePathname();
  const isLicensedBrokerView = pathname.startsWith('/intermediary/operations');
  const [investors, setInvestors] = useState(mockInvestors);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  const filteredInvestors = investors.filter((investor) => {
    const matchesSearch =
      investor.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      investor.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab =
      activeTab === 'all' || investor.investorType === activeTab;
    return matchesSearch && matchesTab;
  });

  const stats = {
    total: investors.length,
    retail: investors.filter((i) => i.investorType === 'retail').length,
    accredited: investors.filter((i) => i.investorType === 'accredited').length,
    institutional: investors.filter((i) => i.investorType === 'institutional').length,
    pending: investors.filter((i) => i.kycStatus === 'pending').length,
    totalInvestment: mockInvestors.reduce((sum, i) => sum + i.totalInvestment, 0),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">投资者管理</h1>
            {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
          </div>
          <p className="text-gray-500 mt-1">
            {isLicensedBrokerView
              ? '管理持牌券商负责运营项目下的投资者账户、认证状态与链上材料。'
              : '该能力已转由持牌券商负责，发行方仅查看项目协作与审核状态。'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            导出报表
          </Button>
        </div>
      </div>

      {!isLicensedBrokerView && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-medium text-amber-900">发行方侧已不再维护投资者管理</p>
              <p className="mt-1 text-sm text-amber-800">
                投资者准入、白名单与账户运营已统一由持牌券商后台负责；发行方请改在项目协作页跟进资料状态与审核进度。
              </p>
            </div>
            <Button asChild className="bg-amber-600 hover:bg-amber-700">
              <a href="/issuer/intermediaries">查看项目协作状态</a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">全部投资者</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
              </div>
              <User className="h-8 w-8 text-gray-400" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">普通投资者</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-2xl font-bold text-gray-600">{stats.retail}</p>
              </div>
              <User className="h-8 w-8 text-gray-400" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">合格投资者</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-2xl font-bold text-amber-600">{stats.accredited}</p>
              </div>
              <Trophy className="h-8 w-8 text-amber-400" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">机构投资者</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-2xl font-bold text-blue-600">{stats.institutional}</p>
              </div>
              <Building2 className="h-8 w-8 text-blue-400" />
            </div>
          </CardContent>
        </Card>
        <Card className={stats.pending > 0 ? 'border-amber-200' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">待审核</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
              </div>
              <Clock className="h-8 w-8 text-amber-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Investment Summary */}
      <Card className="bg-gradient-to-r from-indigo-500 to-purple-600 border-0 text-white">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-indigo-100 text-sm">平台总投资额</p>
              <p className="text-3xl font-bold">
                ${stats.totalInvestment.toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-2 bg-white/20 px-4 py-2 rounded-lg">
              <TrendingUp className="h-5 w-5" />
              <span className="font-medium">+12.5% 本月</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="搜索投资者名称或邮箱..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline" className="gap-2">
          <Filter className="h-4 w-4" />
          筛选
        </Button>
        {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex flex-wrap items-center gap-2">
          <TabsList>
          <TabsTrigger value="all">全部</TabsTrigger>
          <TabsTrigger value="retail" className="gap-1">
            <User className="h-3 w-3" /> 普通
          </TabsTrigger>
          <TabsTrigger value="accredited" className="gap-1">
            <Trophy className="h-3 w-3" /> 合格
          </TabsTrigger>
          <TabsTrigger value="institutional" className="gap-1">
            <Building2 className="h-3 w-3" /> 机构
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-1">
            <TrendingUp className="h-3 w-3" /> 画像分析
          </TabsTrigger>
          </TabsList>
          {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
        </div>

        {/* Investors List Tab */}
        <TabsContent value="all" className="mt-0">
        <InvestorList investors={filteredInvestors} typeConfig={typeConfig} statusConfig={statusConfig} setInvestors={setInvestors} />
      </TabsContent>

      <TabsContent value="retail" className="mt-0">
        <InvestorList investors={filteredInvestors.filter(i => i.investorType === 'retail')} typeConfig={typeConfig} statusConfig={statusConfig} setInvestors={setInvestors} />
      </TabsContent>

      <TabsContent value="accredited" className="mt-0">
        <InvestorList investors={filteredInvestors.filter(i => i.investorType === 'accredited')} typeConfig={typeConfig} statusConfig={statusConfig} setInvestors={setInvestors} />
      </TabsContent>

      <TabsContent value="institutional" className="mt-0">
        <InvestorList investors={filteredInvestors.filter(i => i.investorType === 'institutional')} typeConfig={typeConfig} statusConfig={statusConfig} setInvestors={setInvestors} />
      </TabsContent>

      <TabsContent value="analytics">
        <div className="space-y-6">
          <h3 className="text-lg font-semibold">投资者画像分析</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">地域分布</p>
                <div className="mt-3 space-y-2">
                  {[
                    { region: '中国香港', pct: 42, count: 18 },
                    { region: '新加坡', pct: 25, count: 11 },
                    { region: '中国内地', pct: 18, count: 8 },
                    { region: '其他', pct: 15, count: 6 },
                  ].map((r) => (
                    <div key={r.region} className="flex items-center gap-2">
                      <span className="text-sm w-16">{r.region}</span>
                      <div className="flex-1 bg-muted rounded-full h-2">
                        <div className="bg-primary rounded-full h-2" style={{ width: `${r.pct}%` }} />
                      </div>
                      <span className="text-xs text-muted-foreground w-12 text-right">{r.count}人</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">投资偏好</p>
                <div className="mt-3 space-y-2">
                  {[
                    { type: '货币市场基金', pct: 65 },
                    { type: '固定收益基金', pct: 48 },
                    { type: '股票基金/ETF', pct: 22 },
                    { type: '公司股权', pct: 12 },
                  ].map((p) => (
                    <div key={p.type} className="flex items-center gap-2">
                      <span className="text-sm flex-1 truncate">{p.type}</span>
                      <span className="text-xs text-muted-foreground w-8 text-right">{p.pct}%</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground">持有时间</p>
                <div className="mt-3 space-y-3">
                  <div className="text-center">
                    <p className="text-3xl font-bold text-primary">8.5</p>
                    <p className="text-xs text-muted-foreground">平均持有月数</p>
                  </div>
                  <div className="space-y-1">
                    {[
                      { range: '1-3个月', pct: 15 },
                      { range: '3-6个月', pct: 22 },
                      { range: '6-12个月', pct: 35 },
                      { range: '12个月以上', pct: 28 },
                    ].map((h) => (
                      <div key={h.range} className="flex items-center gap-2">
                        <span className="text-xs w-16">{h.range}</span>
                        <div className="flex-1 bg-muted rounded-full h-1.5">
                          <div className="bg-primary rounded-full h-1.5" style={{ width: `${h.pct}%` }} />
                        </div>
                        <span className="text-xs text-muted-foreground w-8 text-right">{h.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </TabsContent>
      </Tabs>

      {stats.pending > 0 && (
        <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-amber-900">
              有 {stats.pending} 个投资者待审核
            </p>
            <p className="text-sm text-amber-700 mt-1">
              请及时审核投资者的认证申请，以确保他们能够正常进行投资操作。
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
