'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { DataPagination } from '@/components/common/data-pagination';
import { MaterialPreviewDialog, type MaterialPreviewData } from '@/components/common/material-preview-dialog';
import {
  ISSUER_DEMO_MATERIALS,
  INTERMEDIARY_DEMO_MATERIALS,
  getInvestorMaterials,
  type UserSubmittedMaterial,
} from '@/lib/user-submitted-materials';
import {
  Search,
  User,
  Building2,
  Shield,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  TrendingUp,
  Users,
  AlertTriangle,
  Wallet,
  Snowflake,
  Flame,
  ExternalLink,
  Briefcase,
  FileText,
  Award,
  MapPin,
  Phone,
  Mail,
  FileBox,
} from 'lucide-react';

// Types
interface WalletHolding {
  walletAddress: string;
  chain: string;
  rwaAssetName: string;
  rwaAssetId: string;
  balance: number;
  shares: number;
  status: 'active' | 'frozen';
}

interface IssuedAsset {
  id: string;
  name: string;
  type: string;
  status: 'active' | 'under_review' | 'suspended';
  totalSupply: number;
  investors: number;
  annualYield: string;
}

interface UserType {
  id: string;
  name: string;
  email: string;
  role: 'investor' | 'issuer' | 'intermediary' | 'admin';
  investorType?: 'retail' | 'accredited' | 'institutional';
  kycStatus: 'none' | 'basic_pending' | 'basic_verified' | 'accredited_pending' | 'accredited_verified' | 'kyb_pending' | 'kyb_verified' | 'rejected';
  walletAddress?: string;
  totalInvestment?: number;
  registeredAt: string;
  lastActivity: string;
  status: 'active' | 'suspended' | 'pending';
  companyName?: string;
  phone?: string;
  country?: string;
  walletHoldings: WalletHolding[];
  kycExpiryDate?: string;
  kybExpiryDate?: string;
  riskAssessmentExpiryDate?: string;
  riskAssessmentStatus?: 'not_started' | 'completed' | 'expired';
  // Issuer specific
  issuedAssets?: IssuedAsset[];
  kybInfo?: {
    registrationNo: string;
    registeredAddress: string;
    authorizedSignatory: string;
    businessType: string;
    establishedDate: string;
  };
  // Intermediary specific
  intermediaryType?: string;
  licenseNo?: string;
  qualifications?: string[];
  servedProjects?: { name: string; role: string; date: string }[];
  documents?: { name: string; type: string; date: string }[];
}

const CHAIN_CONFIG: Record<string, { color: string; bg: string }> = {
  Ethereum: { color: 'text-blue-700', bg: 'bg-blue-100' },
  Polygon: { color: 'text-purple-700', bg: 'bg-purple-100' },
  Arbitrum: { color: 'text-sky-700', bg: 'bg-sky-100' },
  Optimism: { color: 'text-red-700', bg: 'bg-red-100' },
};

// Mock data
const mockUsers: UserType[] = [
  // Investors
  {
    id: 'inv_001', name: '张明', email: 'zhangming@example.com', role: 'investor', investorType: 'retail',
    kycStatus: 'basic_verified', kycExpiryDate: '2026-01-15', riskAssessmentExpiryDate: '2026-01-15', riskAssessmentStatus: 'completed', walletAddress: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    totalInvestment: 25000, registeredAt: '2024-01-15', lastActivity: '2024-03-15', status: 'active',
    phone: '+86 138****6789', country: '中国香港',
    walletHoldings: [
      { walletAddress: '0x71C7...976F', chain: 'Ethereum', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 15000, shares: 14980, status: 'active' },
      { walletAddress: '0x8B2a...3d4E', chain: 'Polygon', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 10000, shares: 9985, status: 'active' },
    ],
  },
  {
    id: 'inv_002', name: '李华', email: 'lihua@example.com', role: 'investor', investorType: 'retail',
    kycStatus: 'basic_pending', riskAssessmentStatus: 'not_started', totalInvestment: 5000, registeredAt: '2024-03-01', lastActivity: '2024-03-14', status: 'pending',
    phone: '+86 139****1234', country: '中国内地',
    walletHoldings: [
      { walletAddress: '0x3Df5...8aB2', chain: 'Ethereum', rwaAssetName: '亚太投资级债券基金', rwaAssetId: '2', balance: 5000, shares: 4900, status: 'active' },
    ],
  },
  {
    id: 'inv_003', name: '王强', email: 'wangqiang@example.com', role: 'investor', investorType: 'accredited',
    kycStatus: 'accredited_verified', kycExpiryDate: '2026-03-20', riskAssessmentExpiryDate: '2026-03-20', riskAssessmentStatus: 'completed', walletAddress: '0x1234...5678',
    totalInvestment: 150000, registeredAt: '2023-11-20', lastActivity: '2024-03-15', status: 'active',
    phone: '+852 9876****', country: '中国香港',
    walletHoldings: [
      { walletAddress: '0x1234...5678', chain: 'Ethereum', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 80000, shares: 79840, status: 'active' },
      { walletAddress: '0xAbCd...Ef01', chain: 'Polygon', rwaAssetName: '亚太投资级债券基金', rwaAssetId: '2', balance: 45000, shares: 44100, status: 'active' },
      { walletAddress: '0x5678...9Abc', chain: 'Arbitrum', rwaAssetName: '标普500指数ETF', rwaAssetId: '3', balance: 25000, shares: 24000, status: 'active' },
    ],
  },
  {
    id: 'inv_004', name: '陈静', email: 'chenjing@example.com', role: 'investor', investorType: 'accredited',
    kycStatus: 'accredited_pending', riskAssessmentStatus: 'not_started', totalInvestment: 20000, registeredAt: '2024-02-28', lastActivity: '2024-03-13', status: 'pending',
    phone: '+65 8765****', country: '新加坡',
    walletHoldings: [
      { walletAddress: '0xDef0...2345', chain: 'Ethereum', rwaAssetName: '亚太投资级债券基金', rwaAssetId: '2', balance: 20000, shares: 19600, status: 'active' },
    ],
  },
  {
    id: 'inv_005', name: '赵伟', email: 'zhaowei@example.com', role: 'investor', investorType: 'accredited',
    kycStatus: 'rejected', riskAssessmentStatus: 'not_started', totalInvestment: 0, registeredAt: '2024-02-10', lastActivity: '2024-03-10', status: 'suspended',
    walletHoldings: [
      { walletAddress: '0x9aBc...dEf1', chain: 'Ethereum', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 0, shares: 0, status: 'frozen' },
      { walletAddress: '0x4567...89Ab', chain: 'Polygon', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 0, shares: 0, status: 'frozen' },
    ],
  },
  {
    id: 'inv_006', name: '北京创新资本', email: 'contact@bjcapital.com', role: 'investor', investorType: 'institutional',
    kycStatus: 'kyb_verified', kybExpiryDate: '2026-08-01', riskAssessmentExpiryDate: '2026-08-01', riskAssessmentStatus: 'completed', walletAddress: '0xabcd...efgh',
    totalInvestment: 5000000, registeredAt: '2023-06-15', lastActivity: '2024-03-15', status: 'active',
    companyName: '北京创新资本管理有限公司', country: '中国内地',
    walletHoldings: [
      { walletAddress: '0xabcd...efgh', chain: 'Ethereum', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 2000000, shares: 1996000, status: 'active' },
      { walletAddress: '0x1111...2222', chain: 'Polygon', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 1500000, shares: 1498500, status: 'active' },
      { walletAddress: '0x3333...4444', chain: 'Arbitrum', rwaAssetName: '亚太投资级债券基金', rwaAssetId: '2', balance: 800000, shares: 784000, status: 'active' },
      { walletAddress: '0x5555...6666', chain: 'Ethereum', rwaAssetName: '标普500指数ETF', rwaAssetId: '3', balance: 500000, shares: 480000, status: 'active' },
      { walletAddress: '0x7777...8888', chain: 'Optimism', rwaAssetName: '绿色能源基础设施基金', rwaAssetId: '4', balance: 200000, shares: 192000, status: 'active' },
    ],
  },
  {
    id: 'inv_007', name: '上海元禾投资', email: 'info@yuanhefund.com', role: 'investor', investorType: 'institutional',
    kycStatus: 'kyb_pending', riskAssessmentStatus: 'not_started', totalInvestment: 500000, registeredAt: '2024-02-20', lastActivity: '2024-03-12', status: 'pending',
    companyName: '上海元禾股权投资基金', country: '中国内地',
    walletHoldings: [
      { walletAddress: '0xaaaa...bbbb', chain: 'Ethereum', rwaAssetName: '亚太投资级债券基金', rwaAssetId: '2', balance: 300000, shares: 294000, status: 'active' },
      { walletAddress: '0xcccc...dddd', chain: 'Polygon', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 200000, shares: 199800, status: 'active' },
    ],
  },
  {
    id: 'inv_008', name: '深圳鹏华基金', email: 'phfund@phfund.com', role: 'investor', investorType: 'institutional',
    kycStatus: 'kyb_verified', kybExpiryDate: '2026-12-01', riskAssessmentStatus: 'completed', walletAddress: '0x9999...0000',
    totalInvestment: 12000000, registeredAt: '2023-04-01', lastActivity: '2024-03-15', status: 'active',
    companyName: '深圳市鹏华基金管理有限公司', country: '中国内地',
    walletHoldings: [
      { walletAddress: '0x9999...0000', chain: 'Ethereum', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 5000000, shares: 4995000, status: 'active' },
      { walletAddress: '0xeeee...ffff', chain: 'Polygon', rwaAssetName: '全球美元货币市场基金', rwaAssetId: '1', balance: 2000000, shares: 1998000, status: 'active' },
      { walletAddress: '0x1a2b...3c4d', chain: 'Arbitrum', rwaAssetName: '亚太投资级债券基金', rwaAssetId: '2', balance: 1500000, shares: 1470000, status: 'active' },
      { walletAddress: '0x5e6f...7g8h', chain: 'Ethereum', rwaAssetName: '标普500指数ETF', rwaAssetId: '3', balance: 2000000, shares: 1920000, status: 'active' },
      { walletAddress: '0x9i0j...1k2l', chain: 'Optimism', rwaAssetName: '绿色能源基础设施基金', rwaAssetId: '4', balance: 800000, shares: 769000, status: 'active' },
      { walletAddress: '0x3m4n...5o6p', chain: 'Polygon', rwaAssetName: '科技创新股权基金', rwaAssetId: '5', balance: 400000, shares: 380000, status: 'active' },
      { walletAddress: '0x7q8r...9s0t', chain: 'Ethereum', rwaAssetName: '科技创新股权基金', rwaAssetId: '5', balance: 200000, shares: 190000, status: 'active' },
      { walletAddress: '0x1u2v...3w4x', chain: 'Arbitrum', rwaAssetName: '绿色能源基础设施基金', rwaAssetId: '4', balance: 100000, shares: 96000, status: 'frozen' },
    ],
  },
  // Issuers
  {
    id: 'iss_001', name: '亚洲资产管理', email: 'contact@asiablock.com', role: 'issuer',
    kycStatus: 'kyb_verified', kybExpiryDate: '2025-09-30', riskAssessmentStatus: 'expired', walletAddress: '0x1111...2222',
    registeredAt: '2023-01-10', lastActivity: '2024-03-15', status: 'active',
    companyName: '亚洲资产管理有限公司', phone: '+852 2521****', country: '中国香港',
    walletHoldings: [],
    kybInfo: {
      registrationNo: 'HK-2023-001256',
      registeredAddress: '香港中环金融街8号国际金融中心',
      authorizedSignatory: '李建国',
      businessType: '资产管理',
      establishedDate: '2018-03-15',
    },
    issuedAssets: [
      { id: '1', name: '全球美元货币市场基金', type: '货币市场基金', status: 'active', totalSupply: 50000000, investors: 234, annualYield: '4.2%' },
      { id: '3', name: '标普500指数ETF', type: '股票基金及ETF', status: 'active', totalSupply: 30000000, investors: 156, annualYield: '8.5%' },
    ],
  },
  {
    id: 'iss_002', name: '全球债券基金', email: 'info@globalbond.fund', role: 'issuer',
    kycStatus: 'kyb_verified', kybExpiryDate: '2026-06-15', riskAssessmentStatus: 'completed', walletAddress: '0x3333...4444',
    registeredAt: '2023-03-20', lastActivity: '2024-03-14', status: 'active',
    companyName: '全球债券基金有限公司', phone: '+65 6532****', country: '新加坡',
    walletHoldings: [],
    kybInfo: {
      registrationNo: 'SG-2022-005678',
      registeredAddress: '新加坡莱佛士坊1号',
      authorizedSignatory: 'Michael Tan',
      businessType: '基金管理',
      establishedDate: '2015-07-01',
    },
    issuedAssets: [
      { id: '2', name: '亚太投资级债券基金', type: '固定收益/债券基金', status: 'active', totalSupply: 80000000, investors: 312, annualYield: '5.8%' },
      { id: '4', name: '绿色能源基础设施基金', type: '融资租赁资产', status: 'active', totalSupply: 20000000, investors: 89, annualYield: '6.5%' },
    ],
  },
  {
    id: 'iss_003', name: '亚太股权资本', email: 'contact@apacequity.com', role: 'issuer',
    kycStatus: 'kyb_pending', riskAssessmentStatus: 'not_started', registeredAt: '2024-03-01', lastActivity: '2024-03-10', status: 'pending',
    companyName: '亚太股权资本管理', phone: '+81 3 3567****', country: '日本',
    walletHoldings: [],
    kybInfo: {
      registrationNo: 'JP-2024-PENDING',
      registeredAddress: '东京都千代田区丸之内',
      authorizedSignatory: '田中太郎',
      businessType: '私募股权',
      establishedDate: '2020-01-10',
    },
    issuedAssets: [
      { id: '5', name: '科技创新股权基金', type: '公司股权', status: 'under_review', totalSupply: 10000000, investors: 0, annualYield: '12.0%' },
    ],
  },
  {
    id: 'iss_004', name: '北美私募信贷', email: 'us@naprivatecredit.com', role: 'issuer',
    kycStatus: 'kyb_verified', kybExpiryDate: '2026-05-20', riskAssessmentStatus: 'completed', walletAddress: '0x5555...6666',
    registeredAt: '2023-08-15', lastActivity: '2024-03-15', status: 'active',
    companyName: '北美私募信贷集团', phone: '+1 212 555****', country: '美国',
    walletHoldings: [],
    kybInfo: {
      registrationNo: 'US-2023-DE-78901',
      registeredAddress: '纽约曼哈顿华尔街123号',
      authorizedSignatory: 'John Smith',
      businessType: '私募信贷',
      establishedDate: '2012-05-20',
    },
    issuedAssets: [],
  },
  // Intermediaries
  {
    id: 'int_001', name: '德勤会计师事务所', email: 'audit@deloitte.rwa.com', role: 'intermediary',
    kycStatus: 'kyb_verified',
    registeredAt: '2023-02-10', lastActivity: '2024-03-15', status: 'active',
    companyName: '德勤华永会计师事务所', phone: '+852 2852****', country: '中国香港',
    walletHoldings: [],
    intermediaryType: '审计机构',
    licenseNo: 'AUD-HK-2023-001',
    qualifications: ['SFC审计牌照', 'PCAOB注册', 'ISQC 1认证'],
    servedProjects: [
      { name: '全球美元货币市场基金', role: '年度审计', date: '2024-01' },
      { name: '亚太投资级债券基金', role: '季度审计', date: '2024-03' },
      { name: '标普500指数ETF', role: '年度审计', date: '2023-12' },
    ],
    documents: [
      { name: '全球美元货币市场基金-2024年审计报告', type: '审计报告', date: '2024-01-15' },
      { name: '亚太投资级债券基金-Q1审计报告', type: '审计报告', date: '2024-03-30' },
      { name: 'SFC合规意见书', type: '法律意见书', date: '2023-06-15' },
    ],
  },
  {
    id: 'int_002', name: '金杜律师事务所', email: 'legal@kingwood.rwa.com', role: 'intermediary',
    kycStatus: 'kyb_verified',
    registeredAt: '2023-05-20', lastActivity: '2024-03-14', status: 'active',
    companyName: '金杜律师事务所', phone: '+86 10 5878****', country: '中国内地',
    walletHoldings: [],
    intermediaryType: '法律顾问',
    licenseNo: 'LAW-CN-2023-045',
    qualifications: ['中国律师执业许可', '香港执业资格', '证券法律顾问资质'],
    servedProjects: [
      { name: '绿色能源基础设施基金', role: '法律意见书', date: '2024-02' },
      { name: '科技创新股权基金', role: '架构设计', date: '2024-03' },
    ],
    documents: [
      { name: '绿色能源基础设施基金-法律意见书', type: '法律意见书', date: '2024-02-28' },
      { name: '科技创新股权基金-架构设计文件', type: '法律文件', date: '2024-03-10' },
    ],
  },
  {
    id: 'int_003', name: '普华永道咨询', email: 'consulting@pwc.rwa.com', role: 'intermediary',
    kycStatus: 'kyb_pending',
    registeredAt: '2024-01-15', lastActivity: '2024-03-10', status: 'pending',
    companyName: '普华永道咨询(深圳)有限公司', phone: '+86 755 8319****', country: '中国内地',
    walletHoldings: [],
    intermediaryType: '评估机构',
    licenseNo: 'EVAL-CN-2024-PENDING',
    qualifications: ['资产评估资质(审核中)', '房地产估价资质'],
    servedProjects: [
      { name: '绿色能源基础设施基金', role: '资产评估', date: '2024-03' },
    ],
    documents: [
      { name: '绿色能源基础设施基金-资产评估报告(草稿)', type: '评估报告', date: '2024-03-20' },
    ],
  },
  {
    id: 'int_004', name: '安永科技审计', email: 'tech@ey.rwa.com', role: 'intermediary',
    kycStatus: 'kyb_verified',
    registeredAt: '2023-09-01', lastActivity: '2024-03-12', status: 'active',
    companyName: '安永科技审计(香港)有限公司', phone: '+852 2849****', country: '中国香港',
    walletHoldings: [],
    intermediaryType: '技术审计',
    licenseNo: 'TECH-HK-2023-089',
    qualifications: ['智能合约审计认证', 'SOC 2 Type II', 'ISO 27001'],
    servedProjects: [
      { name: '全球美元货币市场基金', role: '智能合约审计', date: '2023-11' },
      { name: '亚太投资级债券基金', role: '智能合约审计', date: '2024-01' },
      { name: '标普500指数ETF', role: '智能合约审计', date: '2024-02' },
    ],
    documents: [
      { name: '全球美元货币市场基金-智能合约审计报告', type: '技术审计', date: '2023-11-20' },
      { name: '亚太投资级债券基金-智能合约审计报告', type: '技术审计', date: '2024-01-15' },
      { name: '标普500指数ETF-智能合约审计报告', type: '技术审计', date: '2024-02-28' },
    ],
  },
  // Admin
  {
    id: 'adm_001', name: '系统管理员', email: 'admin@rwa.com', role: 'admin',
    kycStatus: 'none', walletAddress: '0x0000...0000',
    registeredAt: '2023-01-01', lastActivity: '2024-03-15', status: 'active',
    walletHoldings: [],
  },
];

const investorTypeConfig: Record<string, { label: string; bg: string; text: string }> = {
  retail: { label: '普通', bg: 'bg-gray-100', text: 'text-gray-600' },
  accredited: { label: '合格', bg: 'bg-amber-100', text: 'text-amber-600' },
  institutional: { label: '机构', bg: 'bg-blue-100', text: 'text-blue-600' },
};

const kycStatusConfig: Record<string, { label: string; bg: string; text: string }> = {
  none: { label: '未认证', bg: 'bg-gray-100', text: 'text-gray-600' },
  basic_pending: { label: '基础认证中', bg: 'bg-yellow-100', text: 'text-yellow-600' },
  basic_verified: { label: '基础已认证', bg: 'bg-green-100', text: 'text-green-600' },
  accredited_pending: { label: '合格认证中', bg: 'bg-yellow-100', text: 'text-yellow-600' },
  accredited_verified: { label: '合格已认证', bg: 'bg-green-100', text: 'text-green-600' },
  kyb_pending: { label: '企业认证中', bg: 'bg-yellow-100', text: 'text-yellow-600' },
  kyb_verified: { label: '企业已认证', bg: 'bg-green-100', text: 'text-green-600' },
  rejected: { label: '认证被拒', bg: 'bg-red-100', text: 'text-red-600' },
};

const statusConfig: Record<string, { label: string; color: string }> = {
  active: { label: '正常', color: 'green' },
  suspended: { label: '已冻结', color: 'red' },
  pending: { label: '待审核', color: 'yellow' },
};

const assetStatusConfig: Record<string, { label: string; bg: string; text: string }> = {
  active: { label: '已上线', bg: 'bg-green-100', text: 'text-green-600' },
  under_review: { label: '审核中', bg: 'bg-yellow-100', text: 'text-yellow-600' },
  suspended: { label: '已暂停', bg: 'bg-red-100', text: 'text-red-600' },
};

function getMaterialStatus(user: UserType): { status: MaterialPreviewData['status']; statusLabel: string } {
  if (user.kycStatus === 'rejected') return { status: 'rejected', statusLabel: '已驳回' };
  if (user.kycStatus.includes('verified')) return { status: 'verified', statusLabel: '已验证' };
  if (user.kycStatus.includes('pending')) return { status: 'pending', statusLabel: '审核中' };
  return { status: 'uploaded', statusLabel: '已上传' };
}

function getMaterialsForUser(user: UserType): MaterialPreviewData[] {
  const { status, statusLabel } = getMaterialStatus(user);
  const uploadedAt = user.registeredAt;
  const toPreview = (m: UserSubmittedMaterial): MaterialPreviewData => ({
    label: m.label,
    fileName: m.fileName,
    uploadedAt,
    status,
    statusLabel,
    description: m.description,
    fileSize: '2.1 MB',
  });

  if (user.role === 'investor') {
    const segment = user.investorType === 'institutional' ? 'institutional' : user.investorType === 'accredited' ? 'accredited' : 'retail';
    return getInvestorMaterials(segment).map(toPreview);
  }

  if (user.role === 'issuer') {
    return ISSUER_DEMO_MATERIALS.map(toPreview);
  }

  if (user.role === 'intermediary') {
    return INTERMEDIARY_DEMO_MATERIALS.map(toPreview);
  }

  return [];
}

const ITEMS_PER_PAGE = 10;

export default function UsersManagementPage() {
  const [users, setUsers] = useState<UserType[]>(mockUsers);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'investor' | 'issuer' | 'intermediary' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'pending'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState<UserType | null>(null);
  const [freezeDialog, setFreezeDialog] = useState<{ open: boolean; user: UserType | null; action: 'suspend' | 'activate' }>({ open: false, user: null, action: 'suspend' });
  const [previewMaterial, setPreviewMaterial] = useState<MaterialPreviewData | null>(null);

  const [now] = useState(() => Date.now());
  const thirtyDaysLater = now + 30 * 24 * 60 * 60 * 1000;

  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      if (activeTab !== 'all' && user.role !== activeTab) return false;
      if (statusFilter !== 'all' && user.status !== statusFilter) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        return (
          user.name.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term) ||
          user.companyName?.toLowerCase().includes(term) ||
          user.walletAddress?.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [activeTab, statusFilter, searchTerm, users]);

  const paginatedUsers = filteredUsers.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const handleTabChange = (tab: string) => { setActiveTab(tab as typeof activeTab); setCurrentPage(1); };
  const handleStatusFilterChange = (status: string) => { setStatusFilter(status as typeof statusFilter); setCurrentPage(1); };
  const handleSearch = (value: string) => { setSearchTerm(value); setCurrentPage(1); };

  const stats = useMemo(() => ({
    totalInvestors: users.filter(u => u.role === 'investor').length,
    totalIssuers: users.filter(u => u.role === 'issuer').length,
    totalIntermediaries: users.filter(u => u.role === 'intermediary').length,
    verifiedIntermediaries: users.filter(u => u.role === 'intermediary' && u.kycStatus === 'kyb_verified').length,
    pendingReview: users.filter(u => u.status === 'pending').length,
    suspendedUsers: users.filter(u => u.status === 'suspended').length,
  }), [users]);

  const confirmFreezeUser = () => {
    if (!freezeDialog.user) return;
    if (freezeDialog.action === 'suspend') {
      setUsers(prev => prev.map(u => u.id === freezeDialog.user!.id ? {
        ...u,
        status: 'suspended' as const,
        walletHoldings: u.walletHoldings.map(w => ({ ...w, status: 'frozen' as const })),
      } : u));
    } else {
      setUsers(prev => prev.map(u => u.id === freezeDialog.user!.id ? {
        ...u,
        status: 'active' as const,
        walletHoldings: u.walletHoldings.map(w => ({ ...w, status: 'active' as const })),
      } : u));
    }
    setFreezeDialog({ open: false, user: null, action: 'suspend' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">用户管理</h1>
          </div>
          <p className="text-gray-500">管理所有用户账户、认证状态、白名单钱包和权限</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        <Card><CardContent className="p-3"><div className="flex items-center gap-2"><div className="h-8 w-8 bg-blue-100 rounded-lg flex items-center justify-center"><Users className="h-4 w-4 text-blue-600" /></div><div><p className="text-xs text-gray-500">投资者</p><p className="text-lg font-bold">{stats.totalInvestors}</p></div></div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="flex items-center gap-2"><div className="h-8 w-8 bg-indigo-100 rounded-lg flex items-center justify-center"><Building2 className="h-4 w-4 text-indigo-600" /></div><div><p className="text-xs text-gray-500">发行方</p><p className="text-lg font-bold">{stats.totalIssuers}</p></div></div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="flex items-center gap-2"><div className="h-8 w-8 bg-violet-100 rounded-lg flex items-center justify-center"><Briefcase className="h-4 w-4 text-violet-600" /></div><div><p className="text-xs text-gray-500">中介机构</p><p className="text-lg font-bold">{stats.totalIntermediaries}</p></div></div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="flex items-center gap-2"><div className="h-8 w-8 bg-teal-100 rounded-lg flex items-center justify-center"><Award className="h-4 w-4 text-teal-600" /></div><div><p className="text-xs text-gray-500">已认证</p><p className="text-lg font-bold">{stats.verifiedIntermediaries}</p></div></div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="flex items-center gap-2"><div className="h-8 w-8 bg-yellow-100 rounded-lg flex items-center justify-center"><Clock className="h-4 w-4 text-yellow-600" /></div><div><p className="text-xs text-gray-500">待审核</p><p className="text-lg font-bold">{stats.pendingReview}</p></div></div></CardContent></Card>
        <Card><CardContent className="p-3"><div className="flex items-center gap-2"><div className="h-8 w-8 bg-red-100 rounded-lg flex items-center justify-center"><XCircle className="h-4 w-4 text-red-600" /></div><div><p className="text-xs text-gray-500">已冻结</p><p className="text-lg font-bold">{stats.suspendedUsers}</p></div></div></CardContent></Card>
      </div>

      {/* Main Content */}
      <Card>
      <CardHeader className="pb-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-gray-700">准入角色视图</span>
              <Tabs value={activeTab} onValueChange={handleTabChange}>
                <TabsList>
                  <TabsTrigger value="all" className="gap-1"><Users className="h-4 w-4" />全部</TabsTrigger>
                  <TabsTrigger value="investor" className="gap-1"><User className="h-4 w-4" />投资者</TabsTrigger>
                  <TabsTrigger value="issuer" className="gap-1"><Building2 className="h-4 w-4" />发行方</TabsTrigger>
                  <TabsTrigger value="intermediary" className="gap-1"><Briefcase className="h-4 w-4" />中介机构</TabsTrigger>
                  <TabsTrigger value="admin" className="gap-1"><Shield className="h-4 w-4" />管理员</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input placeholder="搜索用户..." value={searchTerm} onChange={(e) => handleSearch(e.target.value)} className="pl-9 w-64" />
              </div>
              <select value={statusFilter} onChange={(e) => handleStatusFilterChange(e.target.value)} className="h-10 px-3 rounded-md border border-gray-200 text-sm bg-white">
                <option value="all">全部状态</option>
                <option value="active">正常</option>
                <option value="pending">待审核</option>
                <option value="suspended">已冻结</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">用户</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">角色</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">认证状态</th>
                  {(activeTab === "all" || activeTab === "investor") && <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">白名单钱包</th>}
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">相关数据</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">状态</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">操作</th>
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.map((user) => (
                  <tr key={user.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium text-gray-900">{user.name}</p>
                        <p className="text-sm text-gray-500">{user.email}</p>
                        {user.companyName && <p className="text-xs text-gray-400">{user.companyName}</p>}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {user.role === 'investor' && (
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${user.investorType ? `${investorTypeConfig[user.investorType].bg} ${investorTypeConfig[user.investorType].text}` : 'bg-gray-100 text-gray-600'}`}>
                            <User className="h-3 w-3" />{user.investorType ? investorTypeConfig[user.investorType].label : '投资者'}
                          </span>
                        )}
                        {user.role === 'issuer' && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-indigo-100 text-indigo-600"><Building2 className="h-3 w-3" />发行方</span>}
                        {user.role === 'intermediary' && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-violet-100 text-violet-600"><Briefcase className="h-3 w-3" />中介机构</span>}
                        {user.role === 'admin' && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-purple-100 text-purple-600"><Shield className="h-3 w-3" />管理员</span>}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${kycStatusConfig[user.kycStatus].bg} ${kycStatusConfig[user.kycStatus].text}`}>
                        {user.kycStatus.includes('verified') ? <CheckCircle2 className="h-3 w-3" /> : user.kycStatus === 'rejected' ? <XCircle className="h-3 w-3" /> : user.kycStatus.includes('pending') ? <Clock className="h-3 w-3" /> : null}
                        {kycStatusConfig[user.kycStatus].label}
                      </span>
                    </td>
                    {(activeTab === "all" || activeTab === "investor") && (
                    <td className="py-3 px-4">
                      {user.role === 'investor' ? (
                        <div className="flex items-center gap-1">
                          <Wallet className="h-3 w-3 text-gray-400" />
                          <span className="text-sm">{user.walletHoldings.length} 个</span>
                          {user.walletHoldings.some(w => w.status === 'frozen') && (
                            <Badge className="bg-red-100 text-red-700 text-xs ml-1"><Snowflake className="h-3 w-3 mr-0.5" />部分冻结</Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-gray-400">-</span>
                      )}
                    </td>
                    )}
                    <td className="py-3 px-4">
                      {user.role === 'investor' && <span className="text-sm">投资 ${(user.totalInvestment || 0).toLocaleString()}</span>}
                      {user.role === 'issuer' && <span className="text-sm">{user.issuedAssets?.length || 0} 个RWA</span>}
                      {user.role === 'intermediary' && <span className="text-sm">{user.servedProjects?.length || 0} 个项目</span>}
                      {user.role === 'admin' && <span className="text-sm text-gray-400">-</span>}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                        statusConfig[user.status].color === 'green' ? 'bg-green-100 text-green-600' :
                        statusConfig[user.status].color === 'yellow' ? 'bg-yellow-100 text-yellow-600' :
                        'bg-red-100 text-red-600'
                      }`}>
                        {user.status === 'active' && <CheckCircle2 className="h-3 w-3" />}
                        {user.status === 'pending' && <Clock className="h-3 w-3" />}
                        {user.status === 'suspended' && <XCircle className="h-3 w-3" />}
                        {statusConfig[user.status].label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSelectedUser(user)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        {user.role !== 'admin' && (
                          user.status === 'active' ? (
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => setFreezeDialog({ open: true, user, action: 'suspend' })}>
                              <Snowflake className="h-4 w-4" />
                            </Button>
                          ) : user.status === 'suspended' ? (
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => setFreezeDialog({ open: true, user, action: 'activate' })}>
                              <Flame className="h-4 w-4" />
                            </Button>
                          ) : null
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {paginatedUsers.length === 0 && (
                  <tr><td colSpan={7} className="py-12 text-center text-gray-500">没有找到符合条件的用户</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <DataPagination
            currentPage={currentPage}
            pageSize={ITEMS_PER_PAGE}
            totalItems={filteredUsers.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      {/* User Detail Dialog */}
      <Dialog open={!!selectedUser} onOpenChange={(open) => { if (!open) setSelectedUser(null); }}>
        <DialogContent className="sm:max-w-6xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedUser?.role === 'investor' && <><User className="h-5 w-5" />投资者详情</>}
              {selectedUser?.role === 'issuer' && <><Building2 className="h-5 w-5" />发行方详情</>}
              {selectedUser?.role === 'intermediary' && <><Briefcase className="h-5 w-5" />中介机构详情</>}
              {selectedUser?.role === 'admin' && <><Shield className="h-5 w-5" />管理员详情</>}
            </DialogTitle>
            <DialogDescription>
              {selectedUser?.role === 'investor' && `查看投资者 ${selectedUser?.name} 的完整信息、KYC状态、白名单钱包和持仓`}
              {selectedUser?.role === 'issuer' && `查看发行方 ${selectedUser?.name} 的完整信息、KYB认证和发行的RWA资产`}
              {selectedUser?.role === 'intermediary' && `查看中介机构 ${selectedUser?.name} 的完整信息、资质和服务项目`}
              {selectedUser?.role === 'admin' && `查看管理员 ${selectedUser?.name} 的信息`}
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-6">
              {/* Basic Info */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><Mail className="h-4 w-4" />基本信息</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div><p className="text-xs text-gray-400">姓名/公司名</p><p className="font-medium">{selectedUser.name}</p></div>
                  {selectedUser.companyName && <div><p className="text-xs text-gray-400">企业全称</p><p className="font-medium">{selectedUser.companyName}</p></div>}
                  <div><p className="text-xs text-gray-400">角色</p><p className="font-medium">{selectedUser.role === 'investor' ? '投资者' : selectedUser.role === 'issuer' ? '发行方' : selectedUser.role === 'intermediary' ? '中介机构' : '管理员'}</p></div>
                  {selectedUser.investorType && (
                    <div><p className="text-xs text-gray-400">投资者类型</p>
                      <Badge className={`${investorTypeConfig[selectedUser.investorType].bg} ${investorTypeConfig[selectedUser.investorType].text}`}>
                        {investorTypeConfig[selectedUser.investorType].label}
                      </Badge>
                    </div>
                  )}
                  <div><p className="text-xs text-gray-400">认证状态</p><Badge className={`${kycStatusConfig[selectedUser.kycStatus].bg} ${kycStatusConfig[selectedUser.kycStatus].text}`}>{kycStatusConfig[selectedUser.kycStatus].label}</Badge></div>
                  <div><p className="text-xs text-gray-400">账户状态</p>
                    <Badge className={selectedUser.status === 'active' ? 'bg-green-100 text-green-700' : selectedUser.status === 'suspended' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}>
                      {statusConfig[selectedUser.status].label}
                    </Badge>
                  </div>
                  <div><p className="text-xs text-gray-400">注册时间</p><p className="font-medium">{selectedUser.registeredAt}</p></div>
                  <div><p className="text-xs text-gray-400">最后活动</p><p className="font-medium">{selectedUser.lastActivity}</p></div>
                </div>
              </div>

              {/* Contact Info */}
              <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-4">
                <h4 className="text-sm font-semibold text-gray-600 mb-3 flex items-center gap-2"><Phone className="h-4 w-4 text-indigo-500" />联系方式</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-gray-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-gray-400">联系邮箱</p>
                      <p className="font-medium text-gray-900 break-all">{selectedUser.email}</p>
                    </div>
                  </div>
                  {selectedUser.phone ? (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-gray-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-gray-400">联系电话</p>
                        <p className="font-medium text-gray-900">{selectedUser.phone}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-gray-300 shrink-0" />
                      <div>
                        <p className="text-xs text-gray-400">联系电话</p>
                        <p className="text-sm text-gray-400">未提供</p>
                      </div>
                    </div>
                  )}
                  {selectedUser.country && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-gray-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-gray-400">国家/地区</p>
                        <p className="font-medium text-gray-900">{selectedUser.country}</p>
                      </div>
                    </div>
                  )}
                  {selectedUser.walletAddress && (
                    <div className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-gray-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-gray-400">钱包地址</p>
                        <p className="font-mono text-sm font-medium text-gray-900 break-all">{selectedUser.walletAddress}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <Separator />

              {/* Investor: KYC + Wallets + Holdings */}
              {selectedUser.role === 'investor' && (
                <>
                  {/* Investment Summary */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><TrendingUp className="h-4 w-4" />投资总览</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-blue-50 p-3 rounded-lg"><p className="text-xs text-blue-600">累计投资</p><p className="text-lg font-bold text-blue-700">${(selectedUser.totalInvestment || 0).toLocaleString()}</p></div>
                      <div className="bg-emerald-50 p-3 rounded-lg"><p className="text-xs text-emerald-600">白名单钱包</p><p className="text-lg font-bold text-emerald-700">{selectedUser.walletHoldings.length} 个</p></div>
                      <div className="bg-violet-50 p-3 rounded-lg"><p className="text-xs text-violet-600">总持仓市值</p><p className="text-lg font-bold text-violet-700">${selectedUser.walletHoldings.reduce((s, w) => s + w.balance, 0).toLocaleString()}</p></div>
                    </div>
                  </div>
                  <Separator />

                  {/* KYC Details */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><Shield className="h-4 w-4" />KYC 认证信息</h4>
                    <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
                      <div><p className="text-xs text-gray-400">认证类型</p><p className="font-medium">{selectedUser.investorType === 'retail' ? '基础KYC' : selectedUser.investorType === 'accredited' ? '合格投资者认证' : '机构KYB认证'}</p></div>
                      <div><p className="text-xs text-gray-400">当前状态</p><Badge className={`${kycStatusConfig[selectedUser.kycStatus].bg} ${kycStatusConfig[selectedUser.kycStatus].text}`}>{kycStatusConfig[selectedUser.kycStatus].label}</Badge></div>
                      <div><p className="text-xs text-gray-400">证件类型</p><p className="font-medium">{selectedUser.investorType === 'institutional' ? '公司注册证书' : '护照/身份证'}</p></div>
                      <div><p className="text-xs text-gray-400">提交时间</p><p className="font-medium">{selectedUser.registeredAt}</p></div>
                      {selectedUser.kycExpiryDate && <div><p className="text-xs text-gray-400">KYC有效期至</p><p className={`font-medium ${new Date(selectedUser.kycExpiryDate) < new Date() ? 'text-red-600' : new Date(selectedUser.kycExpiryDate) < new Date(thirtyDaysLater) ? 'text-amber-600' : ''}`}>{selectedUser.kycExpiryDate}{new Date(selectedUser.kycExpiryDate) < new Date() && <span className="text-xs ml-1">(已过期)</span>}{new Date(selectedUser.kycExpiryDate) >= new Date() && new Date(selectedUser.kycExpiryDate) < new Date(thirtyDaysLater) && <span className="text-xs ml-1">(即将过期)</span>}</p></div>}
                      {selectedUser.kybExpiryDate && <div><p className="text-xs text-gray-400">KYB有效期至</p><p className={`font-medium ${new Date(selectedUser.kybExpiryDate) < new Date() ? 'text-red-600' : new Date(selectedUser.kybExpiryDate) < new Date(thirtyDaysLater) ? 'text-amber-600' : ''}`}>{selectedUser.kybExpiryDate}{new Date(selectedUser.kybExpiryDate) < new Date() && <span className="text-xs ml-1">(已过期)</span>}</p></div>}
                      {selectedUser.riskAssessmentStatus && <div><p className="text-xs text-gray-400">风险测评</p><Badge className={selectedUser.riskAssessmentStatus === 'completed' ? 'bg-green-100 text-green-700' : selectedUser.riskAssessmentStatus === 'expired' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}>{selectedUser.riskAssessmentStatus === 'completed' ? '已完成' : selectedUser.riskAssessmentStatus === 'expired' ? '已过期' : '未完成'}</Badge></div>}
                      {selectedUser.riskAssessmentExpiryDate && <div><p className="text-xs text-gray-400">风险测评有效期至</p><p className={`font-medium ${new Date(selectedUser.riskAssessmentExpiryDate) < new Date() ? 'text-red-600' : ''}`}>{selectedUser.riskAssessmentExpiryDate}{new Date(selectedUser.riskAssessmentExpiryDate) < new Date() && <span className="text-xs ml-1">(已过期，需重新测评)</span>}</p></div>}
                    </div>
                  </div>
                  <Separator />

                  {/* Wallet Holdings with per-wallet freeze controls */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2">
                      <Wallet className="h-4 w-4" />白名单钱包 & RWA 资产持仓
                      <Badge variant="outline" className="text-xs">{selectedUser.walletHoldings.length} 个钱包</Badge>
                    </h4>
                    {selectedUser.walletHoldings.length > 0 ? (
                      <div className="space-y-3">
                        {selectedUser.walletHoldings.map((holding, idx) => (
                          <div key={idx} className={`p-4 rounded-lg border ${holding.status === 'frozen' ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-white'}`}>
                            <div className="flex items-start justify-between">
                              <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                  <Wallet className="h-4 w-4 text-gray-500" />
                                  <span className="font-mono text-sm font-medium">{holding.walletAddress}</span>
                                  <Badge className={`${(CHAIN_CONFIG[holding.chain] || {}).bg || 'bg-gray-100'} ${(CHAIN_CONFIG[holding.chain] || {}).color || 'text-gray-600'} text-xs`}>{holding.chain}</Badge>
                                  {holding.status === 'frozen' && <Badge className="bg-red-100 text-red-700 text-xs"><Snowflake className="h-3 w-3 mr-0.5" />已冻结</Badge>}
                                </div>
                                <div className="flex items-center gap-2 text-sm">
                                  <ExternalLink className="h-3 w-3 text-gray-400" />
                                  <span>RWA 资产: <span className="font-medium">{holding.rwaAssetName}</span></span>
                                </div>
                                <div className="flex gap-4 text-sm text-gray-500">
                                  <span>份额: {holding.shares.toLocaleString()}</span>
                                  <span>市值: ${holding.balance.toLocaleString()}</span>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-gray-400">持仓市值</p>
                                <p className="text-lg font-bold">${holding.balance.toLocaleString()}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="bg-blue-50 p-3 rounded-lg flex items-start gap-2">
                          <Wallet className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                          <div className="text-sm text-blue-700">
                            <span className="font-medium">总持仓市值: ${(selectedUser.walletHoldings.reduce((s, w) => s + w.balance, 0)).toLocaleString()}</span>
                            {' · '}活跃: {selectedUser.walletHoldings.filter(w => w.status === 'active').length}
                            {selectedUser.walletHoldings.some(w => w.status === 'frozen') && ` · 冻结: ${selectedUser.walletHoldings.filter(w => w.status === 'frozen').length}`}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-400 text-center py-4">该用户暂无白名单钱包</p>
                    )}
                  </div>
                </>
              )}

              {/* Issuer: KYB + Issued Assets */}
              {selectedUser.role === 'issuer' && (
                <>
                  {/* KYB Info */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><Shield className="h-4 w-4" />KYB 企业认证信息</h4>
                    {selectedUser.kybInfo ? (
                      <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
                        <div><p className="text-xs text-gray-400">注册编号</p><p className="font-medium font-mono">{selectedUser.kybInfo.registrationNo}</p></div>
                        <div><p className="text-xs text-gray-400">注册地址</p><p className="font-medium">{selectedUser.kybInfo.registeredAddress}</p></div>
                        <div><p className="text-xs text-gray-400">授权签字人</p><p className="font-medium">{selectedUser.kybInfo.authorizedSignatory}</p></div>
                        <div><p className="text-xs text-gray-400">业务类型</p><p className="font-medium">{selectedUser.kybInfo.businessType}</p></div>
                        <div><p className="text-xs text-gray-400">成立日期</p><p className="font-medium">{selectedUser.kybInfo.establishedDate}</p></div>
                        <div><p className="text-xs text-gray-400">KYB状态</p><Badge className={`${kycStatusConfig[selectedUser.kycStatus].bg} ${kycStatusConfig[selectedUser.kycStatus].text}`}>{kycStatusConfig[selectedUser.kycStatus].label}</Badge></div>
                        {selectedUser.kybExpiryDate && <div><p className="text-xs text-gray-400">KYB有效期至</p><p className={`font-medium ${new Date(selectedUser.kybExpiryDate) < new Date() ? 'text-red-600' : new Date(selectedUser.kybExpiryDate) < new Date(thirtyDaysLater) ? 'text-amber-600' : ''}`}>{selectedUser.kybExpiryDate}{new Date(selectedUser.kybExpiryDate) < new Date() && <span className="text-xs ml-1">(已过期)</span>}{new Date(selectedUser.kybExpiryDate) >= new Date() && new Date(selectedUser.kybExpiryDate) < new Date(thirtyDaysLater) && <span className="text-xs ml-1">(即将过期)</span>}</p></div>}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-400 bg-gray-50 p-4 rounded-lg">暂无KYB认证信息</p>
                    )}
                  </div>
                  <Separator />

                  {/* Issued RWA Assets */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><Building2 className="h-4 w-4" />发行的 RWA 资产</h4>
                    {selectedUser.issuedAssets && selectedUser.issuedAssets.length > 0 ? (
                      <div className="space-y-3">
                        {selectedUser.issuedAssets.map((asset) => (
                          <div key={asset.id} className="p-4 rounded-lg border border-gray-200 bg-white">
                            <div className="flex items-start justify-between">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{asset.name}</span>
                                  <Badge className={`${assetStatusConfig[asset.status].bg} ${assetStatusConfig[asset.status].text} text-xs`}>{assetStatusConfig[asset.status].label}</Badge>
                                </div>
                                <p className="text-sm text-gray-500">{asset.type}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-gray-400">总规模</p>
                                <p className="font-semibold">${asset.totalSupply.toLocaleString()}</p>
                              </div>
                            </div>
                            <div className="flex gap-6 mt-2 text-sm text-gray-500">
                              <span>投资者: {asset.investors} 人</span>
                              <span>年化收益: {asset.annualYield}</span>
                            </div>
                          </div>
                        ))}
                        <div className="bg-indigo-50 p-3 rounded-lg">
                          <div className="text-sm text-indigo-700">
                            <span className="font-medium">发行RWA资产总规模: ${(selectedUser.issuedAssets?.reduce((s, a) => s + a.totalSupply, 0) || 0).toLocaleString()}</span>
                            {' · '}活跃: {selectedUser.issuedAssets?.filter(a => a.status === 'active').length || 0}
                            {' · '}审核中: {selectedUser.issuedAssets?.filter(a => a.status === 'under_review').length || 0}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-400 text-center py-4">该发行方暂未发行RWA资产</p>
                    )}
                  </div>
                </>
              )}

              {/* Intermediary: Qualifications + Projects + Documents */}
              {selectedUser.role === 'intermediary' && (
                <>
                  {/* Qualification Info */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><Award className="h-4 w-4" />资质信息</h4>
                    <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg">
                      <div><p className="text-xs text-gray-400">机构类型</p><p className="font-medium">{selectedUser.intermediaryType}</p></div>
                      <div><p className="text-xs text-gray-400">执业许可编号</p><p className="font-medium font-mono">{selectedUser.licenseNo}</p></div>
                      <div><p className="text-xs text-gray-400">KYB状态</p><Badge className={`${kycStatusConfig[selectedUser.kycStatus].bg} ${kycStatusConfig[selectedUser.kycStatus].text}`}>{kycStatusConfig[selectedUser.kycStatus].label}</Badge></div>
                      <div><p className="text-xs text-gray-400">资质认证</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {selectedUser.qualifications?.map((q, i) => (
                            <Badge key={i} variant="outline" className="text-xs">{q}</Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  <Separator />

                  {/* Served Projects */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><Briefcase className="h-4 w-4" />服务项目</h4>
                    {selectedUser.servedProjects && selectedUser.servedProjects.length > 0 ? (
                      <div className="space-y-2">
                        {selectedUser.servedProjects.map((proj, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-white">
                            <div>
                              <p className="font-medium text-sm">{proj.name}</p>
                              <p className="text-xs text-gray-500">角色: {proj.role}</p>
                            </div>
                            <span className="text-sm text-gray-500">{proj.date}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-400 text-center py-4">暂无服务项目</p>
                    )}
                  </div>
                  <Separator />

                  {/* Documents */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2"><FileText className="h-4 w-4" />出具文件</h4>
                    {selectedUser.documents && selectedUser.documents.length > 0 ? (
                      <div className="space-y-2">
                        {selectedUser.documents.map((doc, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-white">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-gray-400" />
                              <div>
                                <p className="font-medium text-sm">{doc.name}</p>
                                <p className="text-xs text-gray-500">{doc.type}</p>
                              </div>
                            </div>
                            <span className="text-sm text-gray-500">{doc.date}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-400 text-center py-4">暂无出具文件</p>
                    )}
                  </div>
                </>
              )}

              {/* 完善资料 / KYC / KYB 提交的认证材料 */}
              {selectedUser.role !== 'admin' && (() => {
                const materials = getMaterialsForUser(selectedUser);
                const sectionTitle =
                  selectedUser.role === 'investor'
                    ? 'KYC / KYB 认证材料'
                    : selectedUser.role === 'issuer'
                      ? 'KYB 企业认证材料'
                      : '完善资料提交材料';
                const sectionDesc =
                  selectedUser.role === 'investor'
                    ? `投资者 ${selectedUser.name} 在认证流程中提交的所有证件与材料，支持在线预览。`
                    : selectedUser.role === 'issuer'
                      ? `发行方 ${selectedUser.name} 在企业入驻时提交的证照与授权文件，支持在线预览。`
                      : `中介机构 ${selectedUser.name} 在完善资料时提交的机构证照与资质文件，支持在线预览。`;
                return (
                  <>
                    <Separator />
                    <div>
                      <h4 className="text-sm font-semibold text-gray-500 mb-3 flex items-center gap-2">
                        <FileBox className="h-4 w-4" />
                        {sectionTitle}
                        <Badge variant="outline" className="text-xs">{materials.length} 份</Badge>
                      </h4>
                      <p className="text-xs text-gray-400 mb-3">{sectionDesc}</p>
                      {materials.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                          {materials.map((material) => (
                            <button
                              key={`${material.label}-${material.fileName}`}
                              onClick={() => setPreviewMaterial(material)}
                              className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/30"
                            >
                              <div className="flex items-center gap-2">
                                {material.status === 'verified' ? (
                                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                                ) : material.status === 'rejected' ? (
                                  <XCircle className="h-4 w-4 text-red-600" />
                                ) : (
                                  <Clock className="h-4 w-4 text-amber-600" />
                                )}
                                <div>
                                  <p className="text-sm font-medium text-gray-900">{material.label}</p>
                                  <p className="text-xs text-gray-500">{material.fileName}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 text-sm text-indigo-600">
                                <Eye className="h-4 w-4" />
                                <span>预览</span>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-400 text-center py-4">该用户暂无提交的认证材料</p>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setSelectedUser(null)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Freeze/Unfreeze User Dialog */}
      <Dialog open={freezeDialog.open} onOpenChange={(open) => { if (!open) setFreezeDialog({ open: false, user: null, action: 'suspend' }); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{freezeDialog.action === 'suspend' ? '冻结用户' : '解冻用户'}</DialogTitle>
            <DialogDescription>
              {freezeDialog.action === 'suspend' ? `确定要冻结用户 ${freezeDialog.user?.name} 吗？` : `确定要解冻用户 ${freezeDialog.user?.name} 吗？`}
            </DialogDescription>
          </DialogHeader>
          {freezeDialog.action === 'suspend' && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
              <div className="text-sm text-amber-700">
                <p className="font-medium">冻结影响提示</p>
                {freezeDialog.user?.role === 'investor' ? (
                  <>
                    <p className="mt-1">冻结该投资者的链上身份后，该投资者名下的所有白名单钱包持仓将被冻结，无法对 StarrySea 资产发行平台上的资产进行申购、赎回等操作。</p>
                    <p className="mt-1">投资者仍可登录平台查看持仓信息，但无法进行任何交易操作。</p>
                    <p className="mt-2">受影响白名单钱包数量：<span className="font-bold">{freezeDialog.user?.walletHoldings.length || 0} 个</span></p>
                    <p className="mt-1">受影响 RWA 资产持仓总额：<span className="font-bold">${(freezeDialog.user?.walletHoldings.reduce((s, w) => s + w.balance, 0) || 0).toLocaleString()}</span></p>
                  </>
                ) : (
                  <>
                    <p className="mt-1">冻结该用户的平台账号后，该用户将无法登录发行方/中介机构/管理员门户。</p>
                    <p className="mt-1">如需恢复访问权限，需由管理员进行解冻操作。</p>
                  </>
                )}
              </div>
            </div>
          )}
          {freezeDialog.action === 'activate' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
              <Flame className="h-5 w-5 text-green-500 mt-0.5 shrink-0" />
              <div className="text-sm text-green-700">
                <p className="font-medium">解冻影响提示</p>
                {freezeDialog.user?.role === 'investor' ? (
                  <>
                    <p className="mt-1">解冻该投资者的链上身份后，该投资者名下的所有白名单钱包持仓将被解冻，可恢复对 StarrySea 资产发行平台上资产的申购、赎回等操作。</p>
                  </>
                ) : (
                  <>
                    <p className="mt-1">解冻该用户的平台账号后，该用户将恢复发行方/中介机构/管理员门户的登录权限。</p>
                  </>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setFreezeDialog({ open: false, user: null, action: 'suspend' })}>取消</Button>
            <Button variant={freezeDialog.action === 'suspend' ? 'destructive' : 'default'} onClick={confirmFreezeUser}>
              {freezeDialog.action === 'suspend' ? '确认冻结' : '确认解冻'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Material Preview Dialog */}
      <MaterialPreviewDialog
        open={previewMaterial !== null}
        onOpenChange={(open) => { if (!open) setPreviewMaterial(null); }}
        material={previewMaterial}
      />

    </div>
  );
}
