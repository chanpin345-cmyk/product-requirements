'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  FolderSearch,
  Globe,
  Landmark,
  Search,
  Shield,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  getSubscriptionAgreementRecords,
  type SubscriptionAgreementRecord,
} from '@/lib/subscription-agreements';
import {
  AgreementDetailDialog,
  EvidenceFileDetailDialog,
  type AgreementDetailMode,
  type EvidenceFileLike,
} from '@/components/common/rwa-detail-dialogs';
import { toast } from 'sonner';

type UserRole = 'investor' | 'issuer' | 'intermediary';
type InvestorType = 'retail' | 'accredited' | 'institutional';
type EvidenceStatus = 'approved' | 'pending' | 'rejected' | 'completed' | 'expired';

interface ComplianceReport {
  id: string;
  period: string;
  type: 'quarterly' | 'monthly' | 'annual';
  generatedAt: string;
  status: 'completed' | 'generating' | 'scheduled';
  summary: {
    totalAUM: number;
    totalInvestors: number;
    totalSubscriptions: number;
    totalRedemptions: number;
  };
}

interface EvidenceFile {
  id: string;
  name: string;
  category: string;
  owner: string;
  uploadedAt: string;
  status: EvidenceStatus;
}

interface AssessmentRecord {
  id: string;
  name: string;
  score: string;
  result: string;
  completedAt: string;
  status: EvidenceStatus;
}

interface TransactionRecord {
  id: string;
  assetId: string;
  assetName: string;
  assetCode: string;
  type: '认购' | '分红领取' | '赎回' | '退款';
  amount: number;
  shares?: number;
  wallet: string;
  txHash: string;
  status: EvidenceStatus;
  occurredAt: string;
}

interface AssetLink {
  assetId: string;
  assetName: string;
  assetCode: string;
  role: string;
  status: EvidenceStatus;
}

interface ComplianceUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: EvidenceStatus;
  registeredAt: string;
  lastActivity: string;
  investorType?: InvestorType;
  companyName?: string;
  uid?: string;
  wallet?: string;
  country: string;
  identitySummary: string;
  kycKybFiles: EvidenceFile[];
  assessmentRecords: AssessmentRecord[];
  riskDisclosures: EvidenceFile[];
  transactions: TransactionRecord[];
  assetLinks: AssetLink[];
  platformFiles: EvidenceFile[];
}

interface UserEvidenceSection {
  key: string;
  title: string;
  icon: typeof Shield;
  files: EvidenceFile[];
}

interface AssetLedger {
  id: string;
  name: string;
  code: string;
  issuer: string;
  licensedInstitution: string;
  status: EvidenceStatus;
  nav: number;
  aum: number;
  investors: number;
  linkedUsers: string[];
  files: EvidenceFile[];
}

interface UserTimelineEvent {
  id: string;
  time: string;
  title: string;
  description: string;
  status: EvidenceStatus;
}

const ROLE_LABELS: Record<UserRole, string> = {
  investor: '投资者',
  issuer: '发行方',
  intermediary: '中介机构',
};

const INVESTOR_TYPE_LABELS: Record<InvestorType, string> = {
  retail: '普通投资者',
  accredited: '合格个人投资者',
  institutional: '合格机构投资者',
};

const STATUS_CONFIG: Record<EvidenceStatus, { label: string; className: string }> = {
  approved: { label: '已通过', className: 'bg-emerald-100 text-emerald-700' },
  pending: { label: '待审核', className: 'bg-amber-100 text-amber-700' },
  rejected: { label: '已驳回', className: 'bg-red-100 text-red-700' },
  completed: { label: '已完成', className: 'bg-blue-100 text-blue-700' },
  expired: { label: '已过期', className: 'bg-slate-100 text-slate-700' },
};

const MOCK_REPORTS: ComplianceReport[] = [
  { id: '1', period: '2026 Q1', type: 'quarterly', generatedAt: '2026-04-15', status: 'completed', summary: { totalAUM: 125000000, totalInvestors: 342, totalSubscriptions: 156, totalRedemptions: 23 } },
  { id: '2', period: '2026 Q2', type: 'quarterly', generatedAt: '2026-07-15', status: 'completed', summary: { totalAUM: 158000000, totalInvestors: 428, totalSubscriptions: 210, totalRedemptions: 45 } },
  { id: '3', period: '2026 Q3', type: 'quarterly', generatedAt: '2026-10-15', status: 'completed', summary: { totalAUM: 182000000, totalInvestors: 515, totalSubscriptions: 278, totalRedemptions: 62 } },
  { id: '4', period: '2026 Q4', type: 'quarterly', generatedAt: '', status: 'generating', summary: { totalAUM: 0, totalInvestors: 0, totalSubscriptions: 0, totalRedemptions: 0 } },
];

const COMPLIANCE_USERS: ComplianceUser[] = [
  {
    id: 'inv-accredited-001',
    name: '王强',
    email: 'wangqiang@example.com',
    role: 'investor',
    investorType: 'accredited',
    status: 'approved',
    registeredAt: '2026-01-08',
    lastActivity: '2026-05-30 10:24',
    uid: 'UID-INV-20260108-001',
    wallet: '0x8626...1199',
    country: '中国香港',
    identitySummary: '已完成个人 KYC、资产认证、风险测评、RWA知识测评与风险确认书签署。',
    kycKybFiles: [
      { id: 'file-kyc-001', name: '护照身份页.pdf', category: 'KYC身份文件', owner: '王强', uploadedAt: '2026-01-08 09:12', status: 'approved' },
      { id: 'file-kyc-002', name: '人脸识别视频回执.mp4', category: 'KYC人脸核验', owner: '王强', uploadedAt: '2026-01-08 09:16', status: 'approved' },
      { id: 'file-asset-001', name: '银行资产证明.pdf', category: '合格投资者资产认证', owner: '王强', uploadedAt: '2026-01-08 09:24', status: 'approved' },
      { id: 'file-income-001', name: '税单与收入证明.pdf', category: '合格投资者收入认证', owner: '王强', uploadedAt: '2026-01-08 09:27', status: 'approved' },
    ],
    assessmentRecords: [
      { id: 'risk-001', name: '风险承受能力测评', score: '82/100', result: '积极型', completedAt: '2026-01-08 09:40', status: 'completed' },
      { id: 'rwa-001', name: 'RWA知识测评', score: '92/100', result: '通过', completedAt: '2026-01-08 09:45', status: 'completed' },
    ],
    riskDisclosures: [
      { id: 'risk-file-001', name: 'RWA资产投资风险确认书-王强.pdf', category: '风险同意书', owner: '王强', uploadedAt: '2026-01-08 09:50', status: 'approved' },
      { id: 'term-file-001', name: '免责条款手写签名回执.png', category: '免责条款', owner: '王强', uploadedAt: '2026-01-08 09:52', status: 'approved' },
    ],
    transactions: [
      { id: 'tx-001', assetId: '1c', assetName: '投资级公司债券基金', assetCode: 'ybIGC', type: '认购', amount: 10000, shares: 10000, wallet: '0x8626...1199', txHash: '0x98cf8036c4e81f2f0e47a6f9c2890d9aef7a63ee20', status: 'completed', occurredAt: '2026-05-30 10:24' },
      { id: 'tx-002', assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', type: '分红领取', amount: 52.5, wallet: '0x8626...1199', txHash: '0x41d8a2cbe972e1', status: 'completed', occurredAt: '2026-05-20 14:12' },
      { id: 'tx-003', assetId: 'p2', assetName: '亚太投资级债券基金', assetCode: 'AP-IGBF', type: '赎回', amount: 2000, shares: 188.4, wallet: '0x8626...1199', txHash: '0x3fae829caa2011', status: 'pending', occurredAt: '2026-05-28 16:30' },
    ],
    assetLinks: [
      { assetId: '1c', assetName: '投资级公司债券基金', assetCode: 'ybIGC', role: '认购投资者', status: 'approved' },
      { assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', role: '持仓投资者', status: 'approved' },
      { assetId: 'p2', assetName: '亚太投资级债券基金', assetCode: 'AP-IGBF', role: '赎回申请人', status: 'pending' },
    ],
    platformFiles: [],
  },
  {
    id: 'inv-retail-001',
    name: '李明',
    email: 'liming@example.com',
    role: 'investor',
    investorType: 'retail',
    status: 'pending',
    registeredAt: '2026-05-26',
    lastActivity: '2026-05-30 09:10',
    uid: 'UID-INV-20260526-018',
    wallet: '未绑定',
    country: '中国内地',
    identitySummary: '普通投资者，仅可浏览 RWA 产品；未完成合格投资者升级认证，不能参与认购。',
    kycKybFiles: [
      { id: 'file-basic-001', name: '手机号与邮箱注册记录.json', category: '注册资料', owner: '李明', uploadedAt: '2026-05-26 11:04', status: 'completed' },
    ],
    assessmentRecords: [
      { id: 'risk-empty-001', name: '风险承受能力测评', score: '-', result: '未开始', completedAt: '-', status: 'pending' },
      { id: 'rwa-empty-001', name: 'RWA知识测评', score: '-', result: '未开始', completedAt: '-', status: 'pending' },
    ],
    riskDisclosures: [
      { id: 'risk-empty-file-001', name: '风险确认书', category: '风险同意书', owner: '李明', uploadedAt: '-', status: 'pending' },
    ],
    transactions: [],
    assetLinks: [
      { assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', role: '浏览收藏', status: 'completed' },
    ],
    platformFiles: [],
  },
  {
    id: 'inv-institution-001',
    name: '北京创新资本',
    email: 'contact@bjcapital.com',
    role: 'investor',
    investorType: 'institutional',
    status: 'approved',
    registeredAt: '2025-12-15',
    lastActivity: '2026-05-29 18:45',
    uid: 'UID-INS-20251215-006',
    wallet: '0xabcd...efgh',
    country: '中国内地',
    companyName: '北京创新资本管理有限公司',
    identitySummary: '已完成机构 KYB、UBO穿透、董事KYC、资产证明与机构风险确认。',
    kycKybFiles: [
      { id: 'kyb-ins-001', name: '公司注册证书.pdf', category: '机构KYB', owner: '北京创新资本', uploadedAt: '2025-12-15 15:05', status: 'approved' },
      { id: 'kyb-ins-002', name: 'UBO持股结构图.pdf', category: 'UBO穿透', owner: '北京创新资本', uploadedAt: '2025-12-15 15:10', status: 'approved' },
      { id: 'kyb-ins-003', name: '董事身份证明与授权签字人文件.pdf', category: '董事KYC', owner: '北京创新资本', uploadedAt: '2025-12-15 15:18', status: 'approved' },
      { id: 'kyb-ins-004', name: '机构资产证明.pdf', category: '资产验证', owner: '北京创新资本', uploadedAt: '2025-12-15 15:22', status: 'approved' },
    ],
    assessmentRecords: [
      { id: 'risk-ins-001', name: '机构风险测评', score: '76/100', result: '稳健型', completedAt: '2025-12-15 15:36', status: 'completed' },
      { id: 'rwa-ins-001', name: 'RWA知识测评', score: '88/100', result: '通过', completedAt: '2025-12-15 15:41', status: 'completed' },
    ],
    riskDisclosures: [
      { id: 'risk-ins-file-001', name: '机构投资风险确认书.pdf', category: '风险同意书', owner: '北京创新资本', uploadedAt: '2025-12-15 15:48', status: 'approved' },
      { id: 'term-ins-file-001', name: '授权签字人免责条款签名.png', category: '免责条款', owner: '北京创新资本', uploadedAt: '2025-12-15 15:50', status: 'approved' },
    ],
    transactions: [
      { id: 'tx-ins-001', assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', type: '认购', amount: 2000000, shares: 1996000, wallet: '0xabcd...efgh', txHash: '0x78aa12d82f01', status: 'completed', occurredAt: '2026-01-20 11:20' },
      { id: 'tx-ins-002', assetId: 'p4', assetName: '绿色能源基础设施基金', assetCode: 'GEIF', type: '认购', amount: 200000, shares: 192000, wallet: '0x7777...8888', txHash: '0x9c51ab2041d2', status: 'completed', occurredAt: '2026-03-02 10:15' },
    ],
    assetLinks: [
      { assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', role: '机构持仓投资者', status: 'approved' },
      { assetId: 'p4', assetName: '绿色能源基础设施基金', assetCode: 'GEIF', role: '机构持仓投资者', status: 'approved' },
    ],
    platformFiles: [],
  },
  {
    id: 'issuer-001',
    name: '亚洲资产管理',
    email: 'contact@asiablock.com',
    role: 'issuer',
    status: 'approved',
    registeredAt: '2025-09-10',
    lastActivity: '2026-05-30 08:40',
    country: '中国香港',
    companyName: '亚洲资产管理有限公司',
    identitySummary: '发行方已通过 KYB，已提交 RWA 资产首发申请、资产资料包和授权签字人资料。',
    kycKybFiles: [
      { id: 'issuer-kyb-001', name: '商业登记证.pdf', category: '发行方KYB', owner: '亚洲资产管理', uploadedAt: '2025-09-10 10:10', status: 'approved' },
      { id: 'issuer-kyb-002', name: '公司章程.pdf', category: '发行方KYB', owner: '亚洲资产管理', uploadedAt: '2025-09-10 10:12', status: 'approved' },
      { id: 'issuer-kyb-003', name: '授权签字人董事会决议.pdf', category: '授权签字人', owner: '亚洲资产管理', uploadedAt: '2025-09-10 10:15', status: 'approved' },
    ],
    assessmentRecords: [],
    riskDisclosures: [],
    transactions: [],
    assetLinks: [
      { assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', role: '发行方', status: 'approved' },
      { assetId: '1c', assetName: '投资级公司债券基金', assetCode: 'ybIGC', role: '发行申请提交方', status: 'pending' },
    ],
    platformFiles: [
      { id: 'issuer-file-001', name: '产品说明书-MMF-USD.pdf', category: '资产资料包', owner: '亚洲资产管理', uploadedAt: '2026-01-05 11:00', status: 'approved' },
      { id: 'issuer-file-002', name: '资产证明与估值报告-ybIGC.pdf', category: '资产首发申请', owner: '亚洲资产管理', uploadedAt: '2026-05-20 15:22', status: 'pending' },
    ],
  },
  {
    id: 'intermediary-licensed-001',
    name: '香港虚拟资产服务有限公司',
    email: 'ops@hkvasp.example',
    role: 'intermediary',
    status: 'approved',
    registeredAt: '2025-10-20',
    lastActivity: '2026-05-30 09:30',
    country: '中国香港',
    companyName: '香港虚拟资产服务有限公司',
    identitySummary: '持牌券商，负责募资钱包、白名单、链上发行和投资者运营资料维护。',
    kycKybFiles: [
      { id: 'int-kyb-001', name: 'VASP牌照.pdf', category: '中介机构KYB', owner: '香港虚拟资产服务有限公司', uploadedAt: '2025-10-20 14:05', status: 'approved' },
      { id: 'int-kyb-002', name: '合规负责人证明.pdf', category: '监管资质', owner: '香港虚拟资产服务有限公司', uploadedAt: '2025-10-20 14:12', status: 'approved' },
    ],
    assessmentRecords: [],
    riskDisclosures: [],
    transactions: [],
    assetLinks: [
      { assetId: '1c', assetName: '投资级公司债券基金', assetCode: 'ybIGC', role: '持牌券商', status: 'pending' },
      { assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', role: '持牌券商', status: 'approved' },
    ],
    platformFiles: [
      { id: 'wallet-main-001', name: '主募资钱包报备审批文件.pdf', category: '募资钱包报备', owner: '香港虚拟资产服务有限公司', uploadedAt: '2026-05-25 16:10', status: 'approved' },
      { id: 'wallet-sub-001', name: '副募资钱包报备审批文件.pdf', category: '募资钱包报备', owner: '香港虚拟资产服务有限公司', uploadedAt: '2026-05-26 09:30', status: 'pending' },
      { id: 'white-list-001', name: '白名单批次导入记录.csv', category: '投资者运营', owner: '香港虚拟资产服务有限公司', uploadedAt: '2026-05-28 11:20', status: 'completed' },
    ],
  },
  {
    id: 'intermediary-law-001',
    name: '金杜律师事务所',
    email: 'legal@kingwood.rwa.com',
    role: 'intermediary',
    status: 'approved',
    registeredAt: '2025-11-02',
    lastActivity: '2026-05-29 17:18',
    country: '中国内地',
    companyName: '金杜律师事务所',
    identitySummary: '律师事务所，负责发行架构、法律意见书、风险披露条款审阅。',
    kycKybFiles: [
      { id: 'law-kyb-001', name: '律师事务所执业许可证.pdf', category: '中介机构KYB', owner: '金杜律师事务所', uploadedAt: '2025-11-02 10:10', status: 'approved' },
    ],
    assessmentRecords: [],
    riskDisclosures: [],
    transactions: [],
    assetLinks: [
      { assetId: '1c', assetName: '投资级公司债券基金', assetCode: 'ybIGC', role: '律师事务所', status: 'pending' },
    ],
    platformFiles: [
      { id: 'law-file-001', name: 'ybIGC-法律意见书.pdf', category: '法律意见书', owner: '金杜律师事务所', uploadedAt: '2026-05-22 18:00', status: 'pending' },
      { id: 'law-file-002', name: '风险披露条款审阅意见.docx', category: '法律审阅', owner: '金杜律师事务所', uploadedAt: '2026-05-23 12:40', status: 'approved' },
    ],
  },
  {
    id: 'intermediary-audit-001',
    name: '德勤会计师事务所',
    email: 'audit@deloitte.rwa.com',
    role: 'intermediary',
    status: 'approved',
    registeredAt: '2025-11-08',
    lastActivity: '2026-05-28 14:56',
    country: '中国香港',
    companyName: '德勤华永会计师事务所',
    identitySummary: '会计事务所，负责资产审计报告、NAV复核和定期财务报告。',
    kycKybFiles: [
      { id: 'audit-kyb-001', name: '审计执业资质.pdf', category: '中介机构KYB', owner: '德勤会计师事务所', uploadedAt: '2025-11-08 09:24', status: 'approved' },
    ],
    assessmentRecords: [],
    riskDisclosures: [],
    transactions: [],
    assetLinks: [
      { assetId: '1c', assetName: '投资级公司债券基金', assetCode: 'ybIGC', role: '会计事务所', status: 'pending' },
      { assetId: 'p1', assetName: '全球美元货币市场基金', assetCode: 'MMF-USD', role: '会计事务所', status: 'approved' },
    ],
    platformFiles: [
      { id: 'audit-file-001', name: 'ybIGC-审计报告.pdf', category: '审计报告', owner: '德勤会计师事务所', uploadedAt: '2026-05-24 13:15', status: 'pending' },
      { id: 'audit-file-002', name: 'MMF-USD-Q1审计报告.pdf', category: '审计报告', owner: '德勤会计师事务所', uploadedAt: '2026-04-05 09:30', status: 'approved' },
    ],
  },
];

const ASSET_LEDGER: AssetLedger[] = [
  {
    id: '1c',
    name: '投资级公司债券基金',
    code: 'ybIGC',
    issuer: '亚洲资产管理',
    licensedInstitution: '香港虚拟资产服务有限公司',
    status: 'pending',
    nav: 1,
    aum: 10000,
    investors: 1,
    linkedUsers: ['inv-accredited-001', 'issuer-001', 'intermediary-licensed-001', 'intermediary-law-001', 'intermediary-audit-001'],
    files: [
      { id: 'asset-1c-001', name: '资产发行申请表.pdf', category: '资产首发申请', owner: '亚洲资产管理', uploadedAt: '2026-05-20 15:22', status: 'pending' },
      { id: 'asset-1c-002', name: '法律意见书.pdf', category: '参与方交付物-律所', owner: '金杜律师事务所', uploadedAt: '2026-05-22 18:00', status: 'pending' },
      { id: 'asset-1c-003', name: '审计报告.pdf', category: '参与方交付物-会计事务所', owner: '德勤会计师事务所', uploadedAt: '2026-05-24 13:15', status: 'pending' },
      { id: 'asset-1c-004', name: '募资钱包报备审批文件.pdf', category: '参与方交付物-持牌券商', owner: '香港虚拟资产服务有限公司', uploadedAt: '2026-05-25 16:10', status: 'approved' },
    ],
  },
  {
    id: 'p1',
    name: '全球美元货币市场基金',
    code: 'MMF-USD',
    issuer: '亚洲资产管理',
    licensedInstitution: '香港虚拟资产服务有限公司',
    status: 'approved',
    nav: 1.0234,
    aum: 15593000,
    investors: 1523,
    linkedUsers: ['inv-accredited-001', 'inv-institution-001', 'issuer-001', 'intermediary-licensed-001', 'intermediary-audit-001'],
    files: [
      { id: 'asset-p1-001', name: '产品说明书.pdf', category: '资产资料包', owner: '亚洲资产管理', uploadedAt: '2026-01-05 11:00', status: 'approved' },
      { id: 'asset-p1-002', name: 'Q1审计报告.pdf', category: '参与方交付物-会计事务所', owner: '德勤会计师事务所', uploadedAt: '2026-04-05 09:30', status: 'approved' },
    ],
  },
  {
    id: 'p4',
    name: '绿色能源基础设施基金',
    code: 'GEIF',
    issuer: '全球债券基金有限公司',
    licensedInstitution: '新加坡虚拟资产管理有限公司',
    status: 'approved',
    nav: 100,
    aum: 50000000,
    investors: 234,
    linkedUsers: ['inv-institution-001'],
    files: [
      { id: 'asset-p4-001', name: '绿色能源底层资产清单.xlsx', category: '资产资料包', owner: '全球债券基金有限公司', uploadedAt: '2026-02-10 10:00', status: 'approved' },
    ],
  },
];

function formatMoney(value: number) {
  return `$${value.toLocaleString()}`;
}

function StatusBadge({ status }: { status: EvidenceStatus }) {
  const config = STATUS_CONFIG[status];
  return <Badge className={config.className}>{config.label}</Badge>;
}

function FileRow({
  file,
  onView,
  relatedAsset,
}: {
  file: EvidenceFile;
  onView: (file: EvidenceFileLike) => void;
  relatedAsset?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-medium text-gray-900">{file.name}</p>
          <StatusBadge status={file.status} />
        </div>
        <p className="mt-1 text-xs text-gray-500">
          {file.category} · {file.owner} · {file.uploadedAt}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={() => onView({
            ...file,
            sourcePlatform: '管理后台合规数据中心',
            relatedAsset,
          })}
        >
          <Eye className="h-3.5 w-3.5" />
          查看
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={() => toast.success('文件下载已开始', { description: file.name })}
        >
          <Download className="h-3.5 w-3.5" />
          下载
        </Button>
      </div>
    </div>
  );
}

function getUserEvidenceSections(user: ComplianceUser): UserEvidenceSection[] {
  return [
    {
      key: 'identity',
      title: '注册 KYC / KYB / 资产认证资料',
      icon: Shield,
      files: user.kycKybFiles,
    },
    {
      key: 'risk',
      title: '风险同意书 / 免责条款 / 手写签名',
      icon: FileText,
      files: user.riskDisclosures,
    },
    {
      key: 'asset-center',
      title: '资产中心业务资料',
      icon: Building2,
      files: user.platformFiles,
    },
  ].filter(section => section.files.length > 0);
}

function getUserTimeline(user: ComplianceUser, agreements: SubscriptionAgreementRecord[]): UserTimelineEvent[] {
  const events: UserTimelineEvent[] = [
    {
      id: `${user.id}-register`,
      time: user.registeredAt,
      title: '账户注册',
      description: `${ROLE_LABELS[user.role]}账户创建，来源平台：${ROLE_LABELS[user.role]}门户。`,
      status: 'completed',
    },
    ...user.kycKybFiles.map((file) => ({
      id: file.id,
      time: file.uploadedAt,
      title: file.category,
      description: `${file.owner} 上传 ${file.name}`,
      status: file.status,
    })),
    ...user.assessmentRecords.map((record) => ({
      id: record.id,
      time: record.completedAt,
      title: record.name,
      description: `${record.result} · ${record.score}`,
      status: record.status,
    })),
    ...user.riskDisclosures.map((file) => ({
      id: file.id,
      time: file.uploadedAt,
      title: file.category,
      description: `${file.owner} 签署/上传 ${file.name}`,
      status: file.status,
    })),
    ...user.transactions.map((tx) => ({
      id: tx.id,
      time: tx.occurredAt,
      title: `${tx.type} · ${tx.assetCode}`,
      description: `${tx.assetName} · ${formatMoney(tx.amount)} · ${tx.txHash}`,
      status: tx.status,
    })),
    ...agreements.map((record) => ({
      id: record.id,
      time: record.completedAt,
      title: '认购份额协议书归档',
      description: `${record.shareAgreementId} · ${record.assetName}`,
      status: 'completed' as EvidenceStatus,
    })),
  ];

  return events
    .filter((event) => event.time && event.time !== '-')
    .sort((a, b) => b.time.localeCompare(a.time));
}

export default function CompliancePage() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [assetFilter, setAssetFilter] = useState('all');
  const [selectedUser, setSelectedUser] = useState<ComplianceUser | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<AssetLedger | null>(null);
  const [agreementRecords, setAgreementRecords] = useState<SubscriptionAgreementRecord[]>([]);
  const [selectedAgreement, setSelectedAgreement] = useState<{ record: SubscriptionAgreementRecord; mode: AgreementDetailMode } | null>(null);
  const [selectedEvidenceFile, setSelectedEvidenceFile] = useState<EvidenceFileLike | null>(null);

  useEffect(() => {
    setAgreementRecords(getSubscriptionAgreementRecords());
  }, []);

  const filteredUsers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return COMPLIANCE_USERS.filter((user) => {
      const matchRole = roleFilter === 'all' || user.role === roleFilter;
      const matchAsset = assetFilter === 'all' || user.assetLinks.some((asset) => asset.assetId === assetFilter);
      const matchQuery = !normalized || [
        user.name,
        user.email,
        user.companyName,
        user.uid,
        user.wallet,
        user.country,
        user.identitySummary,
        ...user.transactions.flatMap((tx) => [tx.id, tx.assetName, tx.assetCode, tx.type, tx.wallet, tx.txHash, tx.occurredAt]),
        ...user.kycKybFiles.flatMap((file) => [file.name, file.category, file.owner]),
        ...user.riskDisclosures.flatMap((file) => [file.name, file.category, file.owner]),
        ...user.platformFiles.flatMap((file) => [file.name, file.category, file.owner]),
        ...user.assessmentRecords.flatMap((record) => [record.name, record.result, record.score]),
        ...user.assetLinks.flatMap((asset) => [asset.assetName, asset.assetCode, asset.role]),
      ].filter(Boolean).some((item) => String(item).toLowerCase().includes(normalized));

      return matchRole && matchAsset && matchQuery;
    });
  }, [assetFilter, query, roleFilter]);

  const filteredAssets = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return ASSET_LEDGER.filter((asset) => {
      const matchAsset = assetFilter === 'all' || asset.id === assetFilter;
      const matchQuery = !normalized || [
        asset.name,
        asset.code,
        asset.issuer,
        asset.licensedInstitution,
        ...asset.files.flatMap((file) => [file.name, file.owner, file.category]),
      ].some((item) => item.toLowerCase().includes(normalized));

      return matchAsset && matchQuery;
    });
  }, [assetFilter, query]);

  const displayUsers = filteredUsers.length > 0 ? filteredUsers : COMPLIANCE_USERS.slice(0, 3);
  const displayAssets = filteredAssets.length > 0 ? filteredAssets : ASSET_LEDGER.slice(0, 3);

  const stats = useMemo(() => {
    const investorTransactions = COMPLIANCE_USERS.flatMap((user) => user.transactions);
    const allFiles = COMPLIANCE_USERS.flatMap((user) => [
      ...user.kycKybFiles,
      ...user.riskDisclosures,
      ...user.platformFiles,
    ]);

    return {
      users: COMPLIANCE_USERS.length,
      investors: COMPLIANCE_USERS.filter((user) => user.role === 'investor').length,
      assets: ASSET_LEDGER.length,
      transactions: investorTransactions.length,
      files: allFiles.length + ASSET_LEDGER.flatMap((asset) => asset.files).length,
      pending: [...allFiles, ...ASSET_LEDGER.flatMap((asset) => asset.files)].filter((file) => file.status === 'pending').length,
      agreements: agreementRecords.length,
      totalAmount: investorTransactions.reduce((sum, item) => sum + item.amount, 0),
    };
  }, [agreementRecords.length]);

  const handleGenerate = () => {
    setIsGenerating(true);
    setTimeout(() => setIsGenerating(false), 1200);
  };

  const selectedUserAgreements = selectedUser
    ? agreementRecords.filter((record) =>
        record.investorName === selectedUser.name ||
        record.investorId === selectedUser.id ||
        selectedUser.email.split('@')[0]?.toLowerCase() === record.investorName.toLowerCase()
      )
    : [];
  const selectedAssetAgreements = selectedAsset
    ? agreementRecords.filter((record) => record.assetId === selectedAsset.id)
    : [];

  const openUserByAgreement = (record: SubscriptionAgreementRecord) => {
    const matchedUser = COMPLIANCE_USERS.find((user) =>
      user.name === record.investorName ||
      user.id === record.investorId ||
      user.email.split('@')[0]?.toLowerCase() === record.investorName.toLowerCase()
    );
    if (matchedUser) setSelectedUser(matchedUser);
  };

  const openAssetByAgreement = (record: SubscriptionAgreementRecord) => {
    const matchedAsset = ASSET_LEDGER.find((asset) => asset.id === record.assetId);
    if (matchedAsset) setSelectedAsset(matchedAsset);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Shield className="h-6 w-6 text-indigo-600" />
            合规数据中心
          </h1>
          <p className="mt-1 text-gray-500">
            管理后台可按用户身份和 RWA 资产检索三端用户数据、认证材料、测评记录、协议与链上交易。
          </p>
        </div>
        <Button className="gap-2" onClick={handleGenerate} disabled={isGenerating}>
          {isGenerating ? <><Clock className="h-4 w-4 animate-spin" /> 生成中...</> : <><FileText className="h-4 w-4" /> 生成监管报告</>}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-8">
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">覆盖用户</p><p className="mt-1 text-xl font-bold">{stats.users}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">投资者</p><p className="mt-1 text-xl font-bold">{stats.investors}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">RWA资产</p><p className="mt-1 text-xl font-bold">{stats.assets}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">交易记录</p><p className="mt-1 text-xl font-bold">{stats.transactions}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">协议归档</p><p className="mt-1 text-xl font-bold">{stats.agreements}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">资料文件</p><p className="mt-1 text-xl font-bold">{stats.files}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">待审核</p><p className="mt-1 text-xl font-bold text-amber-600">{stats.pending}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-gray-500">交易金额</p><p className="mt-1 text-xl font-bold">{formatMoney(stats.totalAmount)}</p></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">全局检索</CardTitle>
          <CardDescription>支持按用户姓名、邮箱、UID、钱包、RWA资产名称、资产代码、文件名称或参与角色检索。</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 lg:grid-cols-[1fr_180px_240px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索用户、UID、钱包、RWA资产、文件、协议..."
                className="pl-9"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as 'all' | UserRole)}
              className="h-10 rounded-md border border-gray-200 bg-white px-3 text-sm"
            >
              <option value="all">全部身份</option>
              <option value="investor">投资者</option>
              <option value="issuer">发行方</option>
              <option value="intermediary">中介机构</option>
            </select>
            <select
              value={assetFilter}
              onChange={(event) => setAssetFilter(event.target.value)}
              className="h-10 rounded-md border border-gray-200 bg-white px-3 text-sm"
            >
              <option value="all">全部 RWA 资产</option>
              {ASSET_LEDGER.map((asset) => (
                <option key={asset.id} value={asset.id}>{asset.name}（{asset.code}）</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(360px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-600" />
              用户数据台账
            </CardTitle>
            <CardDescription>查看投资者、发行方、中介机构在各自平台产生的全部合规数据。</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="px-3 py-3 font-medium">用户</th>
                    <th className="px-3 py-3 font-medium">身份</th>
                    <th className="px-3 py-3 font-medium">关联资产</th>
                    <th className="px-3 py-3 font-medium">数据范围</th>
                    <th className="px-3 py-3 text-right font-medium">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {displayUsers.map((user) => (
                    <tr key={user.id} className="border-b hover:bg-gray-50">
                      <td className="px-3 py-3">
                        <p className="font-medium text-gray-900">{user.name}</p>
                        <p className="text-xs text-gray-500">{user.email}</p>
                        {user.uid && <p className="text-xs text-gray-400">{user.uid}</p>}
                      </td>
                      <td className="px-3 py-3">
                        <div className="space-y-1">
                          <Badge variant="outline">{ROLE_LABELS[user.role]}</Badge>
                          {user.investorType && <p className="text-xs text-gray-500">{INVESTOR_TYPE_LABELS[user.investorType]}</p>}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex max-w-[260px] flex-wrap gap-1">
                          {user.assetLinks.map((asset) => (
                            <Badge key={`${user.id}-${asset.assetId}`} variant="secondary">{asset.assetCode}</Badge>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge className="bg-slate-100 text-slate-700">{user.kycKybFiles.length} 认证文件</Badge>
                          <Badge className="bg-slate-100 text-slate-700">{user.assessmentRecords.length} 测评</Badge>
                          <Badge className="bg-slate-100 text-slate-700">{user.transactions.length} 交易</Badge>
                          <Badge className="bg-slate-100 text-slate-700">{user.platformFiles.length} 资产中心资料</Badge>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => setSelectedUser(user)}>
                          <FolderSearch className="h-3.5 w-3.5" />
                          查看全量数据
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-sm text-gray-500">当前筛选没有匹配项，已展示演示样例用户数据。</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-indigo-600" />
              RWA资产检索视图
            </CardTitle>
            <CardDescription>从资产维度查看发行方、持牌券商、中介文件和投资者交易。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {displayAssets.map((asset) => (
              <div key={asset.id} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-gray-900">{asset.name}</p>
                      <Badge variant="outline">{asset.code}</Badge>
                      <StatusBadge status={asset.status} />
                    </div>
                    <p className="mt-1 text-xs text-gray-500">发行方：{asset.issuer}</p>
                    <p className="text-xs text-gray-500">持牌券商：{asset.licensedInstitution}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setSelectedAsset(asset)}>详情</Button>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-md bg-slate-50 p-2"><p className="text-gray-500">NAV</p><p className="font-semibold">{asset.nav}</p></div>
                  <div className="rounded-md bg-slate-50 p-2"><p className="text-gray-500">AUM</p><p className="font-semibold">{formatMoney(asset.aum)}</p></div>
                  <div className="rounded-md bg-slate-50 p-2"><p className="text-gray-500">投资者</p><p className="font-semibold">{asset.investors}</p></div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {asset.files.map((file) => (
                    <Badge key={file.id} className="bg-slate-100 text-slate-700">{file.category}</Badge>
                  ))}
                </div>
              </div>
            ))}
            {filteredAssets.length === 0 && (
              <div className="rounded-lg border border-dashed p-4 text-center text-sm text-gray-500">当前筛选没有匹配项，已展示演示样例资产数据。</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-indigo-600" />
              认购协议归档
            </CardTitle>
            <CardDescription>查看投资者签署的认购协议及认购成功后生成的份额协议书。</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(agreementRecords.length > 0 ? agreementRecords : getSubscriptionAgreementRecords()).map((record, index) => (
                <div key={record.id} className="flex items-center justify-between gap-4 rounded-lg border p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium text-gray-900">{record.assetName}</p>
                      <Badge variant="outline">{record.assetCode}</Badge>
                      <Badge className="bg-indigo-100 text-indigo-700">第 {index + 1} 笔</Badge>
                      <Badge className="bg-emerald-100 text-emerald-700">已归档</Badge>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{record.investorName} · {record.investorType} · {record.completedAt}</p>
                    <p className="mt-1 text-xs text-gray-500">认购记录：{record.subscriptionId} · 认购协议：{record.preAgreementId} · 份额协议：{record.shareAgreementId}</p>
                  </div>
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setSelectedAgreement({ record, mode: 'combined' })}>
                    <Eye className="h-3.5 w-3.5" />
                    查看
                  </Button>
                </div>
              ))}
              {agreementRecords.length === 0 && (
                <div className="rounded-lg border border-dashed p-4 text-center text-sm text-gray-500">
                  当前未检索到实时协议，已自动回退到演示协议样例。
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-600" />
              监管报告
            </CardTitle>
            <CardDescription>按监管口径汇总 AUM、投资者结构、链上审计和异常交易。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: TrendingUp, label: 'AUM统计', desc: '规模趋势和分布' },
                { icon: Users, label: '投资者结构', desc: '身份、地域、认证' },
                { icon: Globe, label: '链上审计', desc: '交易摘要与合约' },
                { icon: AlertTriangle, label: '风险控制', desc: '异常交易和预警' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-3 rounded-lg border p-3">
                  <item.icon className="h-5 w-5 text-indigo-500" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">{item.label}</p>
                    <p className="text-xs text-gray-500">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            {MOCK_REPORTS.map((report) => (
              <div key={report.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-gray-900">{report.period} 合规报告</p>
                    <Badge variant="outline">{report.type === 'quarterly' ? '季报' : report.type === 'monthly' ? '月报' : '年报'}</Badge>
                  </div>
                  {report.status === 'completed' ? (
                    <p className="mt-1 text-xs text-gray-500">生成时间：{report.generatedAt} · AUM：${(report.summary.totalAUM / 1000000).toFixed(0)}M · 投资者：{report.summary.totalInvestors}</p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1 text-xs text-amber-600"><Clock className="h-3 w-3 animate-spin" /> 正在生成...</p>
                  )}
                </div>
                {report.status === 'completed' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => toast.success('合规报告导出已开始', { description: `${report.period} 合规报告 PDF 正在生成下载文件。` })}
                  >
                    <Download className="h-3.5 w-3.5" />
                    导出
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!selectedUser} onOpenChange={(open) => { if (!open) setSelectedUser(null); }}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle>用户全量数据详情</DialogTitle>
            <DialogDescription>按身份展示该用户在对应平台产生的认证、测评、协议、交易和资产数据。</DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-5 text-sm">
              <div className="grid gap-3 rounded-lg border bg-slate-50 p-4 md:grid-cols-4">
                <div>
                  <p className="text-xs text-gray-500">用户</p>
                  <p className="font-semibold text-gray-900">{selectedUser.name}</p>
                  <p className="text-xs text-gray-500">{selectedUser.email}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">身份</p>
                  <p className="font-semibold">{ROLE_LABELS[selectedUser.role]}{selectedUser.investorType ? ` / ${INVESTOR_TYPE_LABELS[selectedUser.investorType]}` : ''}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">UID / 钱包</p>
                  <p className="font-mono text-xs">{selectedUser.uid || selectedUser.companyName || '-'}</p>
                  <p className="font-mono text-xs">{selectedUser.wallet || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">状态</p>
                  <StatusBadge status={selectedUser.status} />
                </div>
              </div>

              <div className="rounded-lg border p-4">
                <p className="font-semibold text-gray-900">身份摘要</p>
                <p className="mt-2 text-gray-600">{selectedUser.identitySummary}</p>
              </div>

              {getUserEvidenceSections(selectedUser).map((section) => (
                <section key={section.key} className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold text-gray-900">
                    <section.icon className="h-4 w-4 text-indigo-600" />
                    {section.title}
                  </h3>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {section.files.map((file) => <FileRow key={file.id} file={file} onView={setSelectedEvidenceFile} />)}
                  </div>
                </section>
              ))}

              {selectedUser.assessmentRecords.length > 0 && (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold text-gray-900"><CheckCircle2 className="h-4 w-4 text-indigo-600" />风险测评与 RWA 知识测评</h3>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {selectedUser.assessmentRecords.map((record) => (
                      <div key={record.id} className="rounded-lg border p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-medium text-gray-900">{record.name}</p>
                          <StatusBadge status={record.status} />
                        </div>
                        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                          <div><p className="text-gray-500">得分</p><p className="font-semibold">{record.score}</p></div>
                          <div><p className="text-gray-500">结果</p><p className="font-semibold">{record.result}</p></div>
                          <div><p className="text-gray-500">完成时间</p><p className="font-semibold">{record.completedAt}</p></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="space-y-3">
                <h3 className="flex items-center gap-2 font-semibold text-gray-900"><Landmark className="h-4 w-4 text-indigo-600" />关联 RWA 资产</h3>
                <div className="grid gap-3 lg:grid-cols-3">
                  {selectedUser.assetLinks.map((asset) => (
                    <div key={`${selectedUser.id}-${asset.assetId}`} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline">{asset.assetCode}</Badge>
                        <StatusBadge status={asset.status} />
                      </div>
                      <p className="mt-2 font-medium text-gray-900">{asset.assetName}</p>
                      <p className="mt-1 text-xs text-gray-500">{asset.role}</p>
                    </div>
                  ))}
                </div>
              </section>

              {selectedUser.role === 'investor' && (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold text-gray-900"><Wallet className="h-4 w-4 text-indigo-600" />投资者逐笔交易记录</h3>
                  {selectedUser.transactions.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-slate-50 text-left text-xs text-gray-500">
                            <th className="px-3 py-2 font-medium">时间</th>
                            <th className="px-3 py-2 font-medium">类型</th>
                            <th className="px-3 py-2 font-medium">资产</th>
                            <th className="px-3 py-2 font-medium">金额</th>
                            <th className="px-3 py-2 font-medium">钱包 / Hash</th>
                            <th className="px-3 py-2 font-medium">状态</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedUser.transactions.map((tx) => (
                            <tr key={tx.id} className="border-b last:border-b-0">
                              <td className="px-3 py-3">{tx.occurredAt}</td>
                              <td className="px-3 py-3">{tx.type}</td>
                              <td className="px-3 py-3">{tx.assetName}<p className="text-xs text-gray-500">{tx.assetCode}</p></td>
                              <td className="px-3 py-3">{formatMoney(tx.amount)}{tx.shares ? <p className="text-xs text-gray-500">{tx.shares.toLocaleString()} 份</p> : null}</td>
                              <td className="px-3 py-3 font-mono text-xs">{tx.wallet}<p className="break-all text-gray-500">{tx.txHash}</p></td>
                              <td className="px-3 py-3"><StatusBadge status={tx.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed p-6 text-center text-gray-500">
                      该投资者当前无交易记录（通常为普通投资者未升级）。你可以切换查看上方带交易样本的投资者。
                    </div>
                  )}
                </section>
              )}

              {selectedUserAgreements.length > 0 && (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold text-gray-900"><FileCheck2 className="h-4 w-4 text-indigo-600" />认购协议与份额协议书</h3>
                  <div className="space-y-3">
                    {selectedUserAgreements.map((record, index) => (
                      <div key={record.id} className="rounded-lg border p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium text-gray-900">{record.assetName}</p>
                              <Badge variant="outline">{record.assetCode}</Badge>
                              <Badge className="bg-indigo-100 text-indigo-700">第 {index + 1} 笔</Badge>
                            </div>
                            <p className="mt-1 text-xs text-gray-500">{formatMoney(record.amount)} · {record.shares.toFixed(4)} {record.assetCode} · {record.completedAt}</p>
                            <p className="mt-1 text-xs text-gray-500">认购协议：{record.preAgreementId} · 份额协议：{record.shareAgreementId}</p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openAssetByAgreement(record)}>查看资产</Button>
                          <Button variant="outline" size="sm" onClick={() => openUserByAgreement(record)}>查看投资者</Button>
                          <Button variant="outline" size="sm" onClick={() => setSelectedAgreement({ record, mode: 'preAgreement' })}>查看认购协议</Button>
                          <Button variant="outline" size="sm" onClick={() => setSelectedAgreement({ record, mode: 'shareAgreement' })}>查看份额协议书</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {selectedUser.role === 'investor' && selectedUserAgreements.length === 0 && (
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold text-gray-900"><FileCheck2 className="h-4 w-4 text-indigo-600" />认购协议与份额协议书</h3>
                  <div className="space-y-3 rounded-lg border border-dashed p-6 text-center text-gray-500">
                    <p>该投资者暂无协议记录（通常为普通投资者未认购）。</p>
                    <div className="grid gap-2 text-left md:grid-cols-2">
                      {agreementRecords.slice(0, 2).map((record) => (
                        <div key={`fallback_agreement_${record.id}`} className="rounded-md border bg-slate-50 p-3">
                          <p className="text-sm font-medium text-gray-900">{record.assetName}</p>
                          <p className="mt-1 text-xs text-gray-500">{record.investorName} · {record.completedAt}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              <section className="space-y-3">
                <h3 className="flex items-center gap-2 font-semibold text-gray-900"><Clock className="h-4 w-4 text-indigo-600" />用户事件时间线</h3>
                <div className="space-y-3">
                  {getUserTimeline(selectedUser, selectedUserAgreements).map((event) => (
                    <div key={event.id} className="flex gap-3 rounded-lg border p-3">
                      <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-indigo-500" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-gray-900">{event.title}</p>
                          <StatusBadge status={event.status} />
                        </div>
                        <p className="mt-1 break-all text-xs text-gray-500">{event.time} · {event.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedAsset} onOpenChange={(open) => { if (!open) setSelectedAsset(null); }}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>RWA资产数据详情</DialogTitle>
            <DialogDescription>从资产视角核验发行方、中介机构、投资者交易和所有上传文件。</DialogDescription>
          </DialogHeader>
          {selectedAsset && (
            <div className="space-y-5 text-sm">
              <div className="flex justify-end">
                <Button asChild variant="outline" size="sm" className="gap-1">
                  <Link href={`/admin/assets?tab=${selectedAsset.status === 'pending' || selectedAsset.status === 'rejected' ? 'initial-review' : 'registry'}`}>
                    <FolderSearch className="h-3.5 w-3.5" />
                    前往资产中心
                  </Link>
                </Button>
              </div>
              <div className="grid gap-3 rounded-lg border bg-slate-50 p-4 md:grid-cols-4">
                <div><p className="text-xs text-gray-500">资产</p><p className="font-semibold">{selectedAsset.name}</p><p className="text-xs text-gray-500">{selectedAsset.code}</p></div>
                <div><p className="text-xs text-gray-500">发行方</p><p className="font-semibold">{selectedAsset.issuer}</p></div>
                <div><p className="text-xs text-gray-500">持牌券商</p><p className="font-semibold">{selectedAsset.licensedInstitution}</p></div>
                <div><p className="text-xs text-gray-500">审核状态</p><StatusBadge status={selectedAsset.status} /></div>
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <Card><CardContent className="p-4"><p className="text-xs text-gray-500">NAV</p><p className="mt-1 text-lg font-bold">{selectedAsset.nav}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-gray-500">AUM</p><p className="mt-1 text-lg font-bold">{formatMoney(selectedAsset.aum)}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-gray-500">投资者数量</p><p className="mt-1 text-lg font-bold">{selectedAsset.investors}</p></CardContent></Card>
              </div>
              <section className="space-y-3">
                <h3 className="font-semibold text-gray-900">资产相关文件</h3>
                <div className="grid gap-3 lg:grid-cols-2">
                  {selectedAsset.files.map((file) => <FileRow key={file.id} file={file} onView={setSelectedEvidenceFile} relatedAsset={selectedAsset.name} />)}
                </div>
              </section>
              {selectedAssetAgreements.length > 0 && (
                <section className="space-y-3">
                  <h3 className="font-semibold text-gray-900">该资产下投资者认购协议</h3>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {selectedAssetAgreements.map((record, index) => (
                      <div key={record.id} className="rounded-lg border p-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-gray-900">{record.investorName}</p>
                            <Badge className="bg-indigo-100 text-indigo-700">第 {index + 1} 笔</Badge>
                          </div>
                          <p className="mt-1 text-xs text-gray-500">{formatMoney(record.amount)} · {record.completedAt}</p>
                        </div>
                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => openUserByAgreement(record)}>查看投资者</Button>
                          <Button variant="outline" size="sm" onClick={() => setSelectedAgreement({ record, mode: 'preAgreement' })}>认购协议</Button>
                          <Button variant="outline" size="sm" onClick={() => setSelectedAgreement({ record, mode: 'shareAgreement' })}>份额协议书</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              <section className="space-y-3">
                <h3 className="font-semibold text-gray-900">关联参与方</h3>
                <div className="grid gap-3 lg:grid-cols-2">
                  {COMPLIANCE_USERS.filter((user) => selectedAsset.linkedUsers.includes(user.id)).map((user) => (
                    <div key={user.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                      <div>
                        <p className="font-medium text-gray-900">{user.name}</p>
                        <p className="text-xs text-gray-500">{ROLE_LABELS[user.role]} · {user.assetLinks.find((link) => link.assetId === selectedAsset.id)?.role}</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setSelectedUser(user)}>查看用户数据</Button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AgreementDetailDialog
        open={!!selectedAgreement}
        onOpenChange={(open) => { if (!open) setSelectedAgreement(null); }}
        record={selectedAgreement?.record || null}
        mode={selectedAgreement?.mode || 'combined'}
        description="管理后台归档核查视图，支持查看认购协议与份额协议书详情。"
      />
      <EvidenceFileDetailDialog
        open={!!selectedEvidenceFile}
        onOpenChange={(open) => { if (!open) setSelectedEvidenceFile(null); }}
        file={selectedEvidenceFile}
      />
    </div>
  );
}
