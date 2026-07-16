'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  RotateCcw,
  Search,
  Shield,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DataPagination } from '@/components/common/data-pagination';
import { getAllInvestors, getDefaultInvestorKycReviewSteps, reviewInvestorKyc, type User as AuthUser } from '@/contexts/auth-context';

type InvestorIdentityType = 'retail' | 'accredited' | 'institutional';
type ReviewStatus = 'pending' | 'approved' | 'rejected';
type RiskLevel = 'low' | 'medium' | 'high';
type VerificationStepStatus = 'approved' | 'pending' | 'rejected' | 'needs_review';

interface ReviewFile {
  id: string;
  name: string;
  category: string;
  uploadedAt: string;
  status: VerificationStepStatus;
  source: string;
  note?: string;
}

interface VerificationStep {
  key: string;
  label: string;
  status: VerificationStepStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewer?: string;
  comment?: string;
}

interface InvestorFullProfile {
  displayName: string;
  email: string;
  phone: string;
  region: string;
  walletAddress: string;
  registeredAt: string;
  identityType: InvestorIdentityType;
  riskLevel: RiskLevel;
  reviewStatus: ReviewStatus;
  submittedAt: string;
  lastReviewedAt: string;
  accountId: string;
  uid: string;
  basicInfo: Array<{ label: string; value: string }>;
  identityInfo: Array<{ label: string; value: string }>;
  kycSummary: string;
  assetCertificationSummary: string;
  assessmentSummary: string;
  riskStatementSummary: string;
  verificationSteps: VerificationStep[];
  files: ReviewFile[];
}

const riskConfig: Record<RiskLevel, { label: string; className: string }> = {
  low: { label: '低风险', className: 'bg-emerald-100 text-emerald-700' },
  medium: { label: '中风险', className: 'bg-amber-100 text-amber-700' },
  high: { label: '高风险', className: 'bg-red-100 text-red-700' },
};

const statusConfig: Record<ReviewStatus, { label: string; className: string; icon: React.ComponentType<{ className?: string }> }> = {
  pending: { label: '待审核', className: 'bg-amber-100 text-amber-700', icon: Clock },
  approved: { label: '已通过', className: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  rejected: { label: '已拒绝', className: 'bg-red-100 text-red-700', icon: XCircle },
};

const stepStatusConfig: Record<VerificationStepStatus, { label: string; className: string }> = {
  approved: { label: '已通过', className: 'bg-emerald-100 text-emerald-700' },
  pending: { label: '待审核', className: 'bg-amber-100 text-amber-700' },
  rejected: { label: '已拒绝', className: 'bg-red-100 text-red-700' },
  needs_review: { label: '需复核', className: 'bg-orange-100 text-orange-700' },
};

const identityTypeConfig: Record<InvestorIdentityType, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  retail: { label: '普通投资者', icon: User },
  accredited: { label: '合格个人投资者', icon: Shield },
  institutional: { label: '合格机构投资者', icon: Building2 },
};

const INITIAL_PROFILES: InvestorFullProfile[] = [
  {
    displayName: '张明',
    email: 'zhangming@example.com',
    phone: '+86 138-1111-2222',
    region: '中国香港',
    walletAddress: '0x81A2...91cF',
    registeredAt: '2026-05-10 10:23',
    identityType: 'accredited',
    riskLevel: 'low',
    reviewStatus: 'pending',
    submittedAt: '2026-05-30 09:12',
    lastReviewedAt: '-',
    accountId: 'INV-2026-00018',
    uid: 'UID-ACCR-10018',
    basicInfo: [
      { label: '姓名', value: '张明' },
      { label: '邮箱', value: 'zhangming@example.com' },
      { label: '手机号', value: '+86 138-1111-2222' },
      { label: '注册时间', value: '2026-05-10 10:23' },
      { label: '当前身份', value: '普通投资者（申请升级为合格个人）' },
    ],
    identityInfo: [
      { label: '证件类型', value: '护照' },
      { label: '证件号码', value: 'P****1234' },
      { label: '地址', value: '香港中环金融街 88 号' },
      { label: '主钱包地址', value: '0x81A2...91cF' },
    ],
    kycSummary: '已提交身份证明、人脸识别与地址证明，等待管理员终审。',
    assetCertificationSummary: '已提交银行资产证明与收入证明，资产规模满足合格个人门槛。',
    assessmentSummary: '投资等级测评：A 级（进取型）；RWA知识测评：92 分。',
    riskStatementSummary: '已签署《风险认知书》与《免责条款》，签署方式：手写签名 + 钱包签名。',
    verificationSteps: [
      { key: 'kyc', label: 'KYC 实名认证', status: 'approved', submittedAt: '2026-05-28 14:23', reviewedAt: '2026-05-28 17:42', reviewer: '管理员A', comment: '证件清晰，地址证明有效。' },
      { key: 'asset', label: '资产认证', status: 'pending', submittedAt: '2026-05-30 09:12', comment: '待核验资产证明真实性。' },
      { key: 'risk-level', label: '投资等级测评', status: 'approved', submittedAt: '2026-05-29 16:10', reviewedAt: '2026-05-29 16:11', reviewer: '系统自动' },
      { key: 'rwa-exam', label: 'RWA 知识测评', status: 'approved', submittedAt: '2026-05-29 16:15', reviewedAt: '2026-05-29 16:16', reviewer: '系统自动' },
      { key: 'disclaimer', label: '风险认知书/免责条款', status: 'approved', submittedAt: '2026-05-29 16:20', reviewedAt: '2026-05-29 16:21', reviewer: '系统自动' },
    ],
    files: [
      { id: 'f1', name: '护照扫描件.pdf', category: 'KYC', uploadedAt: '2026-05-28 14:01', status: 'approved', source: '投资者本人' },
      { id: 'f2', name: '地址证明_银行账单.pdf', category: 'KYC', uploadedAt: '2026-05-28 14:04', status: 'approved', source: '投资者本人' },
      { id: 'f3', name: '资产证明_银行对账单.pdf', category: '资产认证', uploadedAt: '2026-05-30 09:01', status: 'pending', source: '投资者本人', note: '待核验近三个月流水完整性' },
      { id: 'f4', name: '收入证明_税单.pdf', category: '资产认证', uploadedAt: '2026-05-30 09:03', status: 'pending', source: '投资者本人' },
      { id: 'f5', name: '风险认知书签署记录.pdf', category: '签署文件', uploadedAt: '2026-05-29 16:21', status: 'approved', source: '系统归档' },
    ],
  },
  {
    displayName: '鼎盛投资基金',
    email: 'kyc@dingsheng-fund.com',
    phone: '+852 5123 7788',
    region: '中国香港',
    walletAddress: '0xF7cd...83a2',
    registeredAt: '2026-04-22 08:11',
    identityType: 'institutional',
    riskLevel: 'medium',
    reviewStatus: 'pending',
    submittedAt: '2026-05-29 12:40',
    lastReviewedAt: '2026-05-31 10:15',
    accountId: 'INV-2026-00007',
    uid: 'UID-INS-00007',
    basicInfo: [
      { label: '机构名称', value: '鼎盛投资基金管理有限公司' },
      { label: '邮箱', value: 'kyc@dingsheng-fund.com' },
      { label: '联系方式', value: '+852 5123 7788' },
      { label: '注册时间', value: '2026-04-22 08:11' },
      { label: '当前身份', value: '合格机构投资者（复核中）' },
    ],
    identityInfo: [
      { label: '机构注册号', value: 'HK-REG-2019-00567' },
      { label: '机构地址', value: '香港湾仔港湾道 18 号中环广场' },
      { label: 'UBO', value: '黄志强（持股 62%）' },
      { label: '主钱包地址', value: '0xF7cd...83a2' },
    ],
    kycSummary: '已完成 KYB、董事 KYC、UBO 穿透认证；其中 UBO 补件后进入复核。',
    assetCertificationSummary: '已提交审计财报、机构资产证明与授权签字文件。',
    assessmentSummary: '投资等级测评：机构专业级；RWA知识测评：通过。',
    riskStatementSummary: '授权签字人已签署风险认知书及机构免责条款，签名链路完整。',
    verificationSteps: [
      { key: 'kyb', label: 'KYB 企业认证', status: 'approved', submittedAt: '2026-05-24 09:20', reviewedAt: '2026-05-26 11:32', reviewer: '管理员B' },
      { key: 'ubo', label: 'UBO 穿透认证', status: 'needs_review', submittedAt: '2026-05-29 12:40', reviewedAt: '2026-05-31 10:15', reviewer: '管理员B', comment: '补件已提交，等待二次核验。' },
      { key: 'asset', label: '机构资产认证', status: 'approved', submittedAt: '2026-05-29 12:00', reviewedAt: '2026-05-30 15:10', reviewer: '管理员A' },
      { key: 'risk-level', label: '投资等级测评', status: 'approved', submittedAt: '2026-05-29 12:05', reviewedAt: '2026-05-29 12:06', reviewer: '系统自动' },
      { key: 'rwa-exam', label: 'RWA 知识测评', status: 'approved', submittedAt: '2026-05-29 12:07', reviewedAt: '2026-05-29 12:08', reviewer: '系统自动' },
      { key: 'disclaimer', label: '风险认知书/免责条款', status: 'approved', submittedAt: '2026-05-29 12:09', reviewedAt: '2026-05-29 12:10', reviewer: '系统自动' },
    ],
    files: [
      { id: 'i1', name: '公司注册证书.pdf', category: 'KYB', uploadedAt: '2026-05-24 09:00', status: 'approved', source: '机构管理员' },
      { id: 'i2', name: '董事会授权决议.pdf', category: 'KYB', uploadedAt: '2026-05-24 09:06', status: 'approved', source: '机构管理员' },
      { id: 'i3', name: 'UBO穿透结构图_v2.pdf', category: 'UBO', uploadedAt: '2026-05-29 12:40', status: 'needs_review', source: '机构管理员', note: '需补充受益链路说明' },
      { id: 'i4', name: '审计财报_2025.pdf', category: '资产认证', uploadedAt: '2026-05-29 11:58', status: 'approved', source: '机构管理员' },
      { id: 'i5', name: '机构免责条款签署记录.pdf', category: '签署文件', uploadedAt: '2026-05-29 12:10', status: 'approved', source: '系统归档' },
    ],
  },
  {
    displayName: '赵磊',
    email: 'zhaolei@example.com',
    phone: '+86 139-0000-6677',
    region: '中国内地',
    walletAddress: '0x22Bd...73Fa',
    registeredAt: '2026-05-01 13:32',
    identityType: 'accredited',
    riskLevel: 'high',
    reviewStatus: 'rejected',
    submittedAt: '2026-05-27 11:45',
    lastReviewedAt: '2026-05-28 09:26',
    accountId: 'INV-2026-00021',
    uid: 'UID-ACCR-10021',
    basicInfo: [
      { label: '姓名', value: '赵磊' },
      { label: '邮箱', value: 'zhaolei@example.com' },
      { label: '手机号', value: '+86 139-0000-6677' },
      { label: '注册时间', value: '2026-05-01 13:32' },
      { label: '当前身份', value: '普通投资者（升级被驳回）' },
    ],
    identityInfo: [
      { label: '证件类型', value: '身份证' },
      { label: '证件号码', value: 'CN****3456' },
      { label: '地址', value: '广州市天河区珠江新城' },
      { label: '主钱包地址', value: '0x22Bd...73Fa' },
    ],
    kycSummary: '基础 KYC 通过，但资产认证材料不完整导致升级认证被驳回。',
    assetCertificationSummary: '收入证明缺失关键页，资产证明有效期超出要求。',
    assessmentSummary: '投资等级测评：B 级（稳健型）；RWA知识测评：78 分（通过线）。',
    riskStatementSummary: '已签署风险认知书，但因资产认证未通过仍不可进入认购。',
    verificationSteps: [
      { key: 'kyc', label: 'KYC 实名认证', status: 'approved', submittedAt: '2026-05-25 10:10', reviewedAt: '2026-05-25 16:30', reviewer: '管理员A' },
      { key: 'asset', label: '资产认证', status: 'rejected', submittedAt: '2026-05-27 11:45', reviewedAt: '2026-05-28 09:26', reviewer: '管理员C', comment: '资产证明过期，收入证明缺页。' },
      { key: 'risk-level', label: '投资等级测评', status: 'approved', submittedAt: '2026-05-27 12:00', reviewedAt: '2026-05-27 12:01', reviewer: '系统自动' },
      { key: 'rwa-exam', label: 'RWA 知识测评', status: 'approved', submittedAt: '2026-05-27 12:05', reviewedAt: '2026-05-27 12:06', reviewer: '系统自动' },
      { key: 'disclaimer', label: '风险认知书/免责条款', status: 'approved', submittedAt: '2026-05-27 12:10', reviewedAt: '2026-05-27 12:11', reviewer: '系统自动' },
    ],
    files: [
      { id: 'r1', name: '身份证正反面.pdf', category: 'KYC', uploadedAt: '2026-05-25 10:02', status: 'approved', source: '投资者本人' },
      { id: 'r2', name: '地址证明.pdf', category: 'KYC', uploadedAt: '2026-05-25 10:04', status: 'approved', source: '投资者本人' },
      { id: 'r3', name: '资产证明_过期版.pdf', category: '资产认证', uploadedAt: '2026-05-27 11:41', status: 'rejected', source: '投资者本人', note: '文件日期超过 6 个月' },
      { id: 'r4', name: '收入证明_缺页.pdf', category: '资产认证', uploadedAt: '2026-05-27 11:44', status: 'rejected', source: '投资者本人', note: '缺少签章页' },
    ],
  },
];

function mapInvestorToReviewProfile(investor: AuthUser): InvestorFullProfile {
  const nowLabel = new Date().toLocaleString('zh-CN');
  const isInstitutional = investor.investorType === 'institutional';
  const isPending = investor.kycStatus.endsWith('_pending');
  const isVerified = investor.kycStatus.endsWith('_verified');
  const isRejected = investor.kycStatus === 'rejected';
  const reviewStatus: ReviewStatus = isRejected ? 'rejected' : isVerified ? 'approved' : 'pending';
  const identityType: InvestorIdentityType = investor.investorType === 'institutional'
    ? 'institutional'
    : investor.investorType === 'accredited'
      ? 'accredited'
      : 'retail';
  const rejectedReason = investor.kycRejectionReason || '资产认证材料需补充。';
  const submittedAt = isPending || isRejected || isVerified ? nowLabel : '尚未提交';
  const displayName = investor.companyName || investor.name;

  return {
    displayName,
    email: investor.email,
    phone: '-',
    region: '-',
    walletAddress: investor.walletAddress || investor.whitelistWallets?.[0]?.address || '-',
    registeredAt: investor.id.startsWith('investor_') ? investor.id.replace('investor_', '') : '-',
    identityType,
    riskLevel: isInstitutional ? 'medium' : 'low',
    reviewStatus,
    submittedAt,
    lastReviewedAt: isRejected || isVerified ? nowLabel : '-',
    accountId: investor.id,
    uid: `UID-${identityType === 'institutional' ? 'INS' : identityType === 'accredited' ? 'ACCR' : 'RET'}-${investor.id.slice(-6).toUpperCase()}`,
    basicInfo: [
      { label: isInstitutional ? '机构名称' : '姓名', value: displayName },
      { label: '邮箱', value: investor.email },
      { label: '当前身份', value: identityType === 'institutional' ? '合格机构投资者申请' : identityType === 'accredited' ? '合格个人投资者申请' : '普通投资者' },
      { label: '认证状态', value: investor.kycStatus },
    ],
    identityInfo: [
      { label: '账户ID', value: investor.id },
      { label: '主钱包地址', value: investor.walletAddress || '-' },
      { label: '白名单钱包数', value: String(investor.whitelistWallets?.length || 0) },
      { label: '认证文件', value: investor.accreditationDoc || (isInstitutional ? '机构 KYB 材料待审核' : '资产证明材料待审核') },
    ],
    kycSummary: isInstitutional ? '机构 KYB、董事 KYC、UBO 穿透和授权签字资料待审核。' : '基础 KYC 与合格个人升级资料待审核。',
    assetCertificationSummary: isRejected ? `审核驳回：${rejectedReason}` : '资产证明、收入证明或机构资产证明等待管理员核验。',
    assessmentSummary: '风险测评、RWA 知识测评和风险认知书结果已归档，管理员可结合文件复核。',
    riskStatementSummary: '风险认知书/免责条款提交状态随认证申请一并归档。',
    verificationSteps: (investor.kycReviewSteps?.length ? investor.kycReviewSteps : getDefaultInvestorKycReviewSteps(investor, submittedAt)).map((step) => ({
      key: step.key,
      label: step.label,
      status: step.status,
      submittedAt: step.submittedAt || submittedAt,
      reviewedAt: step.reviewedAt,
      reviewer: step.reviewer,
      comment: step.comment || (isRejected && step.key === 'asset' ? rejectedReason : undefined),
    })),
    files: [
      {
        id: `${investor.id}_asset`,
        name: investor.accreditationDoc || (isInstitutional ? '机构资产证明_待审核.pdf' : '资产证明_待审核.pdf'),
        category: isInstitutional ? '机构资产认证' : '资产认证',
        uploadedAt: submittedAt,
        status: reviewStatus === 'rejected' ? 'rejected' : reviewStatus === 'approved' ? 'approved' : 'pending',
        source: '投资者门户',
        note: isRejected ? rejectedReason : '来自投资者门户升级认证提交',
      },
    ],
  };
}

function mergeProfilesWithStoredInvestors(storedInvestors: AuthUser[]) {
  const profileMap = new Map<string, InvestorFullProfile>();
  INITIAL_PROFILES.forEach((profile) => profileMap.set(profile.email.trim().toLowerCase(), profile));
  storedInvestors.forEach((investor) => {
    if (investor.role !== 'investor') return;
    const shouldShowInAdmin =
      investor.kycStatus !== 'none' ||
      investor.investorType !== 'retail' ||
      investor.email.includes('demo-new-investor');
    if (!shouldShowInAdmin) return;
    profileMap.set(investor.email.trim().toLowerCase(), mapInvestorToReviewProfile(investor));
  });
  return Array.from(profileMap.values());
}

export default function AdminQualifiedInvestorReviewPage() {
  const [profiles, setProfiles] = useState<InvestorFullProfile[]>(INITIAL_PROFILES);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | RiskLevel>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | InvestorIdentityType>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;
  const [detailDialog, setDetailDialog] = useState<{ open: boolean; profile: InvestorFullProfile | null }>({ open: false, profile: null });
  const [fileDialog, setFileDialog] = useState<{ open: boolean; profile: InvestorFullProfile | null }>({ open: false, profile: null });
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; profile: InvestorFullProfile | null; reason: string; stepKey: string }>({ open: false, profile: null, reason: '', stepKey: 'asset' });

  const loadInvestorProfiles = async () => {
    const investors = await getAllInvestors();
    setProfiles(mergeProfilesWithStoredInvestors(investors));
  };

  useEffect(() => {
    loadInvestorProfiles();
  }, []);

  const filteredProfiles = useMemo(() => {
    return profiles.filter((profile) => {
      const keyword = searchQuery.trim().toLowerCase();
      const matchesKeyword =
        !keyword ||
        profile.displayName.toLowerCase().includes(keyword) ||
        profile.email.toLowerCase().includes(keyword) ||
        profile.uid.toLowerCase().includes(keyword) ||
        profile.accountId.toLowerCase().includes(keyword) ||
        profile.phone.toLowerCase().includes(keyword);
      const matchesStatus = statusFilter === 'all' || profile.reviewStatus === statusFilter;
      const matchesRisk = riskFilter === 'all' || profile.riskLevel === riskFilter;
      const matchesType = typeFilter === 'all' || profile.identityType === typeFilter;
      return matchesKeyword && matchesStatus && matchesRisk && matchesType;
    });
  }, [profiles, riskFilter, searchQuery, statusFilter, typeFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, riskFilter, typeFilter]);

  const paginatedProfiles = useMemo(
    () => filteredProfiles.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredProfiles, currentPage],
  );

  const stats = useMemo(
    () => ({
      total: profiles.length,
      pending: profiles.filter((item) => item.reviewStatus === 'pending').length,
      approved: profiles.filter((item) => item.reviewStatus === 'approved').length,
      rejected: profiles.filter((item) => item.reviewStatus === 'rejected').length,
    }),
    [profiles],
  );

  const updateReviewStatus = async (target: InvestorFullProfile, status: ReviewStatus, reason?: string, rejectedStepKey = 'asset') => {
    const rejectedStep = target.verificationSteps.find((step) => step.key === rejectedStepKey);
    if (status === 'approved' || status === 'rejected') {
      await reviewInvestorKyc(target.email, status === 'approved', reason, rejectedStepKey, rejectedStep?.label || '资产认证');
    }
    setProfiles((prev) =>
      prev.map((profile) => {
        if (profile.uid !== target.uid) return profile;
        const updatedSteps = profile.verificationSteps.map((step) => {
          if (status === 'approved' && step.status !== 'approved') {
            return { ...step, status: 'approved' as const, reviewedAt: new Date().toISOString().slice(0, 10), reviewer: '管理员' };
          }
          if (status === 'rejected' && step.key === rejectedStepKey) {
            return { ...step, status: 'rejected' as const, reviewedAt: new Date().toISOString().slice(0, 10), reviewer: '管理员', comment: reason || step.comment };
          }
          return step;
        });
        return {
          ...profile,
          reviewStatus: status,
          lastReviewedAt: new Date().toISOString().slice(0, 10),
          verificationSteps: updatedSteps,
          assetCertificationSummary:
            status === 'rejected'
              ? `审核驳回：${reason || '资产认证材料需补充。'}`
              : profile.assetCertificationSummary,
        };
      }),
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">合格投资者审核</h1>
        <p className="mt-1 text-gray-500">管理员可查看投资者注册、KYC/KYB、资产认证、测评与签署全量资料，并完成审核。</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <SummaryCard icon={Shield} iconClassName="bg-blue-100 text-blue-600" title="总申请数" value={stats.total} />
        <SummaryCard icon={Clock} iconClassName="bg-amber-100 text-amber-600" title="待审核" value={stats.pending} />
        <SummaryCard icon={CheckCircle2} iconClassName="bg-emerald-100 text-emerald-600" title="已通过" value={stats.approved} />
        <SummaryCard icon={XCircle} iconClassName="bg-red-100 text-red-600" title="已拒绝" value={stats.rejected} />
      </div>

      <Card className="border-0 shadow-lg">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="按姓名、邮箱、手机号、UID、DID检索"
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | ReviewStatus)}
              >
                <option value="all">全部状态</option>
                <option value="pending">待审核</option>
                <option value="approved">已通过</option>
                <option value="rejected">已拒绝</option>
              </select>
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | InvestorIdentityType)}
              >
                <option value="all">全部类型</option>
                <option value="retail">普通投资者</option>
                <option value="accredited">合格个人投资者</option>
                <option value="institutional">合格机构投资者</option>
              </select>
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value as 'all' | RiskLevel)}
              >
                <option value="all">全部风险等级</option>
                <option value="low">低风险</option>
                <option value="medium">中风险</option>
                <option value="high">高风险</option>
              </select>
              {(statusFilter !== 'all' || riskFilter !== 'all' || typeFilter !== 'all' || searchQuery) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-gray-500 hover:text-gray-700"
                  onClick={() => { setSearchQuery(''); setStatusFilter('all'); setRiskFilter('all'); setTypeFilter('all'); }}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  重置
                </Button>
              )}
            </div>
          </div>
          {(statusFilter !== 'all' || riskFilter !== 'all' || typeFilter !== 'all') && (
            <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
              <span>已筛选出 {filteredProfiles.length} 条记录</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle>合格投资者审核队列 ({filteredProfiles.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>申请人</TableHead>
                <TableHead>申请类型</TableHead>
                <TableHead>UID / DID</TableHead>
                <TableHead>风险承受等级</TableHead>
                <TableHead>审核状态</TableHead>
                <TableHead>提交时间</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProfiles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    暂无匹配的审核记录
                  </TableCell>
                </TableRow>
              ) : (
                paginatedProfiles.map((profile) => {
                  const identityInfo = identityTypeConfig[profile.identityType];
                  const statusInfo = statusConfig[profile.reviewStatus];
                  const riskInfo = riskConfig[profile.riskLevel];
                  const StatusIcon = statusInfo.icon;
                  const IdentityIcon = identityInfo.icon;
                  return (
                    <TableRow key={profile.uid}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{profile.displayName}</p>
                          <p className="text-sm text-gray-500">{profile.email}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          <IdentityIcon className="mr-1 h-3 w-3" />
                          {identityInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs">
                          <p className="font-mono">{profile.uid}</p>
                          <p className="text-gray-500">{profile.accountId}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={riskInfo.className}>{riskInfo.label}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusInfo.className}>
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {statusInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">{profile.submittedAt}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="icon" title="查看完整信息" onClick={() => setDetailDialog({ open: true, profile })}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" title="查看全部文件" onClick={() => setFileDialog({ open: true, profile })}>
                            <FileText className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="下载审核报告"
                            onClick={() => {
                              toast.success('审核报告已生成', {
                                description: `${profile.displayName} 的合格投资者审核报告已准备下载。`,
                              });
                            }}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          {profile.reviewStatus === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                                onClick={() => {
                                  updateReviewStatus(profile, 'approved');
                                  toast.success('审核已通过', { description: `${profile.displayName} 已通过合格投资者审核。` });
                                }}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                通过
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                                onClick={() => setRejectDialog({
                                  open: true,
                                  profile,
                                  reason: '',
                                  stepKey: profile.verificationSteps.find((step) => step.status !== 'approved')?.key || 'asset',
                                })}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                拒绝
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          <DataPagination
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={filteredProfiles.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      <Dialog open={detailDialog.open} onOpenChange={(open) => setDetailDialog({ open, profile: open ? detailDialog.profile : null })}>
        <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>投资者审核全量信息</DialogTitle>
            <DialogDescription>
              {detailDialog.profile?.displayName} · {detailDialog.profile?.email}
            </DialogDescription>
          </DialogHeader>
          {detailDialog.profile && (
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-4">
                <InfoTile label="UID" value={detailDialog.profile.uid} mono />
                <InfoTile label="账户ID" value={detailDialog.profile.accountId} mono />
                <InfoTile label="注册时间" value={detailDialog.profile.registeredAt} />
                <InfoTile label="最近审核时间" value={detailDialog.profile.lastReviewedAt} />
              </div>

              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">基础信息</h3>
                <div className="grid gap-3 rounded-lg border p-4 md:grid-cols-2">
                  {detailDialog.profile.basicInfo.map((item) => (
                    <InfoCell key={item.label} label={item.label} value={item.value} />
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">认证身份信息</h3>
                <div className="grid gap-3 rounded-lg border p-4 md:grid-cols-2">
                  {detailDialog.profile.identityInfo.map((item) => (
                    <InfoCell key={item.label} label={item.label} value={item.value} />
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">认证与测评结果</h3>
                <div className="grid gap-3 rounded-lg border p-4 md:grid-cols-2">
                  <InfoCell label="KYC/KYB结果" value={detailDialog.profile.kycSummary} />
                  <InfoCell label="资产认证结果" value={detailDialog.profile.assetCertificationSummary} />
                  <InfoCell label="测评结果" value={detailDialog.profile.assessmentSummary} />
                  <InfoCell label="风险认知书/免责条款" value={detailDialog.profile.riskStatementSummary} />
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">流程步骤审核记录</h3>
                <div className="space-y-2 rounded-lg border p-4">
                  {detailDialog.profile.verificationSteps.map((step) => (
                    <div key={step.key} className="rounded-md border bg-slate-50 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">{step.label}</p>
                        <Badge className={stepStatusConfig[step.status].className}>{stepStatusConfig[step.status].label}</Badge>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        提交：{step.submittedAt} {step.reviewedAt ? `| 审核：${step.reviewedAt}` : ''}
                        {step.reviewer ? ` | 审核人：${step.reviewer}` : ''}
                      </div>
                      {step.comment ? <p className="mt-1 text-xs text-gray-600">备注：{step.comment}</p> : null}
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-700">提交文件总览（注册 + 认证）</h3>
                <div className="space-y-2 rounded-lg border p-4">
                  {detailDialog.profile.files.map((file) => (
                    <div key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-white p-3">
                      <div>
                        <p className="text-sm font-medium">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {file.category} · 来源：{file.source} · 上传时间：{file.uploadedAt}
                        </p>
                        {file.note ? <p className="text-xs text-amber-700">备注：{file.note}</p> : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={stepStatusConfig[file.status].className}>{stepStatusConfig[file.status].label}</Badge>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toast.success('开始查看文件', { description: file.name })}
                        >
                          查看
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toast.success('开始下载文件', { description: file.name })}
                        >
                          下载
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailDialog({ open: false, profile: null })}>
              关闭
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={fileDialog.open} onOpenChange={(open) => setFileDialog({ open, profile: open ? fileDialog.profile : null })}>
        <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>投资者提交文件</DialogTitle>
            <DialogDescription>{fileDialog.profile?.displayName} 的注册与认证资料</DialogDescription>
          </DialogHeader>
          {fileDialog.profile && (
            <div className="space-y-2">
              {fileDialog.profile.files.map((file) => (
                <div key={file.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {file.category} · {file.uploadedAt} · {file.source}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={stepStatusConfig[file.status].className}>{stepStatusConfig[file.status].label}</Badge>
                    <Button size="sm" variant="outline" onClick={() => toast.success('开始查看文件', { description: file.name })}>
                      查看
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => toast.success('开始下载文件', { description: file.name })}>
                      下载
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setFileDialog({ open: false, profile: null })}>
              关闭
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectDialog.open} onOpenChange={(open) => setRejectDialog({ open, profile: open ? rejectDialog.profile : null, reason: open ? rejectDialog.reason : '', stepKey: open ? rejectDialog.stepKey : 'asset' })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>拒绝合格投资者认证</DialogTitle>
            <DialogDescription>拒绝 {rejectDialog.profile?.displayName} 的合格投资者认证申请</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
              <p className="text-sm text-red-700">驳回后，投资者可在对应步骤补充资料并重新提交审核。</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">驳回步骤 *</label>
              <select
                className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                value={rejectDialog.stepKey}
                onChange={(e) => setRejectDialog((prev) => ({ ...prev, stepKey: e.target.value }))}
              >
                {(rejectDialog.profile?.verificationSteps || []).map((step) => (
                  <option key={step.key} value={step.key}>{step.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">驳回原因 *</label>
              <textarea
                className="mt-1 min-h-[84px] w-full rounded-md border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                placeholder="请输入驳回原因，例如：资产证明过期、收入证明缺页、签署不完整等"
                value={rejectDialog.reason}
                onChange={(e) => setRejectDialog((prev) => ({ ...prev, reason: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog({ open: false, profile: null, reason: '', stepKey: 'asset' })}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!rejectDialog.profile) return;
                const reason = rejectDialog.reason.trim();
                if (!reason) {
                  toast.error('请填写驳回原因');
                  return;
                }
                const rejectedStepLabel = rejectDialog.profile.verificationSteps.find((step) => step.key === rejectDialog.stepKey)?.label || '指定步骤';
                updateReviewStatus(rejectDialog.profile, 'rejected', reason, rejectDialog.stepKey);
                toast.error('认证已驳回', { description: `${rejectDialog.profile.displayName} 的「${rejectedStepLabel}」需补正。` });
                setRejectDialog({ open: false, profile: null, reason: '', stepKey: 'asset' });
              }}
            >
              确认驳回
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  iconClassName,
  title,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconClassName: string;
  title: string;
  value: number;
}) {
  return (
    <Card className="border-0 shadow-lg">
      <CardContent className="pt-6">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${iconClassName}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-sm text-gray-500">{title}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function InfoTile({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border bg-slate-50 p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={mono ? 'mt-1 font-mono text-sm' : 'mt-1 text-sm font-medium'}>{value}</p>
    </div>
  );
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-gray-900">{value}</p>
      <Separator className="mt-2" />
    </div>
  );
}
