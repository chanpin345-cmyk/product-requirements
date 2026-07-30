'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  User,
  Wallet,
  Shield,
  Bell,
  Key,
  Globe,
  Building2,
  CheckCircle2,
  Plus,
  Trash2,
  Copy,
  LogOut,
  Clock,
  XCircle,
  AlertTriangle,
  Loader2,
  Smartphone,
  Mail,
  Eye,
  EyeOff,
  Monitor,
  Camera,
  Fingerprint,
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  FileText,
  RefreshCw,
  ArrowRight,
  Trophy,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import {
  Alert,
  AlertDescription,
} from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  getCurrentUser,
} from '@/lib/mock-data';
import { getProductsForInvestor } from '@/lib/product-utils';
import type { InvestorUser, Wallet as InvestorWallet } from '@/types';
import {
  getDefaultInvestorKycReviewSteps,
  useAuth,
  type InvestorKycReviewStep,
  type User as AuthUser,
  type WalletInfo,
} from '@/contexts/auth-context';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { DocumentCenterPanel } from '@/components/common/document-center-panel';
import { TwoFactorAuthSettings } from '@/components/common/two-factor-auth-settings';
import { MaterialPreviewDialog, type MaterialPreviewData } from '@/components/common/material-preview-dialog';
import { getInvestorDocumentItems } from '@/lib/rwa-ops-data';
import { buildInvestorKycHref, getInvestorKycTarget } from '@/lib/investor-certification-flow';

import { cn } from '@/lib/utils';

// 投资者已持仓的RWA项目ID列表（与portfolio页面的h1-h5对应）
const HELD_PRODUCT_IDS = ['1', '2b', '3b', '4', '3'];

// 支持的链
const SUPPORTED_CHAINS = [
  { id: 'ethereum', name: '以太坊', symbol: 'ETH' },
  { id: 'polygon', name: 'Polygon', symbol: 'MATIC' },
  { id: 'arbitrum', name: 'Arbitrum', symbol: 'ARB' },
  { id: 'optimism', name: 'Optimism', symbol: 'OP' },
  { id: 'base', name: 'Base', symbol: 'BASE' },
];

// 演示用钱包数据 - 包含RWA白名单关联
interface WhitelistEntry {
  assetId: string;
  assetName: string;
  assetTicker: string;
  chain: string;
  status: 'active' | 'frozen';
}

interface WalletInfoWithWhitelist extends WalletInfo {
  whitelistEntries?: WhitelistEntry[];
  targetAssetId?: string;
  targetAssetName?: string;
}

const DEMO_WALLETS: WalletInfoWithWhitelist[] = [
  {
    id: 'wallet_demo_1',
    address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    chain: 'ethereum',
    status: 'verified',
    addedAt: '2024-01-15T10:00:00Z',
    verifiedAt: '2024-01-16T10:00:00Z',
    whitelistEntries: [
      { assetId: '1', assetName: 'Global Money Market Fund', assetTicker: 'ybGMMF', chain: 'ethereum', status: 'active' },
      { assetId: '2', assetName: 'US Treasury Bond Fund', assetTicker: 'ybUSTB', chain: 'ethereum', status: 'active' },
    ],
  },
  {
    id: 'wallet_demo_2',
    address: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
    chain: 'polygon',
    status: 'verified',
    addedAt: '2024-01-20T10:00:00Z',
    verifiedAt: '2024-01-21T10:00:00Z',
    whitelistEntries: [
      { assetId: '1', assetName: 'Global Money Market Fund', assetTicker: 'ybGMMF', chain: 'polygon', status: 'active' },
    ],
  },
  {
    id: 'wallet_demo_3',
    address: '0xdF3e18d64BC6A983f673Ab319CCaE4f1a57C7097',
    chain: 'arbitrum',
    status: 'pending',
    addedAt: '2024-03-10T08:30:00Z',
    targetAssetId: '3',
    targetAssetName: 'Global Equity Index ETF',
  },
  {
    id: 'wallet_demo_4',
    address: '0x5B38Da6a701c568545dCfcB03FcB875f56beddC4',
    chain: 'optimism',
    status: 'pending',
    addedAt: '2024-03-12T14:20:00Z',
    targetAssetId: '5',
    targetAssetName: 'Green Energy Finance Lease',
  },
  {
    id: 'wallet_demo_5',
    address: '0xAb8483F64d9C6d1EcF9b849Ae677dD3315835cb2',
    chain: 'base',
    status: 'rejected',
    addedAt: '2024-02-28T09:15:00Z',
    rejectedReason: '钱包地址格式不正确或与身份信息不匹配',
  },
];

function isSeedDemoInvestorAccount(authUser: AuthUser | null | undefined) {
  return authUser?.role === 'investor' && authUser.id.startsWith('investor_demo_');
}

function mapAuthKycStatusToSettingsStatus(status: AuthUser['kycStatus']): InvestorUser['kycStatus'] {
  if (status === 'rejected') return 'rejected';
  if (status.endsWith('_pending')) return 'under_review';
  if (status.endsWith('_verified')) return 'approved';
  return 'not_submitted';
}

function mapAuthWalletToSettingsWallet(wallet: WalletInfo): WalletInfoWithWhitelist {
  return {
    ...wallet,
    whitelistEntries: [],
  };
}

function mapAuthWalletToInvestorWallet(wallet: WalletInfo): InvestorWallet {
  return {
    id: wallet.id,
    address: wallet.address,
    chainId: wallet.chain as InvestorWallet['chainId'],
    isVerified: wallet.status === 'verified',
    verifiedAt: wallet.verifiedAt,
  };
}

function buildSettingsUserFromAuth(authUser: AuthUser): InvestorUser {
  const now = new Date().toISOString();
  const normalizedKycStatus = mapAuthKycStatusToSettingsStatus(authUser.kycStatus);
  const authWallets = authUser.whitelistWallets || [];

  return {
    id: authUser.id,
    email: authUser.email,
    name: authUser.name,
    userType: 'investor',
    status: 'active',
    createdAt: now,
    updatedAt: now,
    investorType: authUser.investorType,
    kycStatus: normalizedKycStatus,
    tradingAccountStatus: normalizedKycStatus,
    wallets: authWallets.map(mapAuthWalletToInvestorWallet),
    phone: undefined,
    country: authUser.companyName ? undefined : '',
    profileCompleted: Boolean(authUser.name && authUser.email),
  };
}

const reviewStepStatusMeta: Record<InvestorKycReviewStep['status'], { label: string; className: string; icon: typeof Clock }> = {
  pending: { label: '待后台审核', className: 'bg-amber-100 text-amber-700', icon: Clock },
  approved: { label: '已通过', className: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  rejected: { label: '已驳回', className: 'bg-red-100 text-red-700', icon: XCircle },
  needs_review: { label: '需复核', className: 'bg-orange-100 text-orange-700', icon: AlertTriangle },
};

function buildCertificationSteps(authUser: AuthUser | null | undefined, fallbackUser: InvestorUser): InvestorKycReviewStep[] {
  if (authUser?.role === 'investor') {
    if (authUser.kycReviewSteps?.length) return authUser.kycReviewSteps;
    return getDefaultInvestorKycReviewSteps(authUser);
  }
  return getDefaultInvestorKycReviewSteps({
    investorType: fallbackUser.investorType,
    kycStatus: fallbackUser.kycStatus === 'approved' ? 'accredited_verified' : fallbackUser.kycStatus === 'rejected' ? 'rejected' : 'accredited_pending',
  });
}

function getInvestorDate(authUser: AuthUser | null | undefined, field: keyof Pick<AuthUser, 'kycVerifiedAt' | 'kycExpiresAt' | 'kybVerifiedAt' | 'kybExpiresAt' | 'riskAssessmentVerifiedAt' | 'riskAssessmentExpiresAt'>, fallback: string) {
  return authUser?.role === 'investor' && authUser[field] ? String(authUser[field]) : fallback;
}

// 会话设备数据
interface Session {
  id: string;
  device: string;
  browser: string;
  location: string;
  ip: string;
  lastActive: string;
  current: boolean;
}

// 通知类型
interface NotificationPref {
  id: string;
  label: string;
  description: string;
  email: boolean;
  push: boolean;
}

export default function SettingsPage() {
  const { user: authUser, isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const { currentRole } = useDemoMode();
  const [user, setUser] = useState<InvestorUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoInvestor, setIsDemoInvestor] = useState(false);
  const [activeNav, setActiveNav] = useState('profile');
  const [wallets, setWallets] = useState<WalletInfoWithWhitelist[]>([]);
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [selectedChain, setSelectedChain] = useState<string>('ethereum');
  const [selectedRWAProject, setSelectedRWAProject] = useState<string>('');
  const [walletAddress, setWalletAddress] = useState('');
  const [addingWallet, setAddingWallet] = useState(false);
  const [addSuccess, setAddSuccess] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [deleteConfirmWallet, setDeleteConfirmWallet] = useState<WalletInfoWithWhitelist | null>(null);

  // 安全模块状态
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showSessionsModal, setShowSessionsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [previewMaterial, setPreviewMaterial] = useState<MaterialPreviewData | null>(null);
  const [sessions, setSessions] = useState<Session[]>([
    { id: '1', device: 'MacBook Pro', browser: 'Chrome 122', location: '上海, 中国', ip: '192.168.1.100', lastActive: '当前', current: true },
    { id: '2', device: 'iPhone 15 Pro', browser: 'Safari', location: '上海, 中国', ip: '192.168.1.101', lastActive: '2小时前', current: false },
    { id: '3', device: 'Windows 电脑', browser: 'Firefox 123', location: '北京, 中国', ip: '10.0.0.50', lastActive: '3天前', current: false },
  ]);

  const [notifications, setNotifications] = useState<NotificationPref[]>([
    { id: 'security', label: '安全提醒', description: '账户异常登录、密码修改等安全事件', email: true, push: true },
    { id: 'dividends', label: '分红发放', description: '分红收益到账通知', email: true, push: true },
    { id: 'transactions', label: '交易更新', description: '认购、赎回等交易状态变更', email: true, push: true },
    { id: 'nav', label: '净值变动', description: '产品净值重大变化提醒', email: true, push: false },
    { id: 'marketing', label: '产品推荐', description: '新产品上线、活动优惠信息', email: false, push: false },
    { id: 'reports', label: '报告生成', description: '定期报告、审计报告完成通知', email: true, push: false },
  ]);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      if (authLoading) return;

      setLoading(true);
      try {
        if (isAuthenticated && authUser?.role === 'investor') {
          const isSeedDemoAccount = isSeedDemoInvestorAccount(authUser);
          const userData = buildSettingsUserFromAuth(authUser);
          if (cancelled) return;
          setUser(userData);
          setWallets(
            authUser.whitelistWallets?.length
              ? authUser.whitelistWallets.map(mapAuthWalletToSettingsWallet)
              : isSeedDemoAccount && authUser.investorType !== 'retail'
                ? DEMO_WALLETS
                : []
          );
          setIsDemoInvestor(isSeedDemoAccount);
          return;
        }

        if (isAuthenticated) {
          if (cancelled) return;
          setUser(null);
          setWallets([]);
          setIsDemoInvestor(false);
          return;
        }

        const demoInvestorRole = currentRole?.startsWith('investor_') ? currentRole : undefined;
        const userData = await getCurrentUser(demoInvestorRole);
        if (cancelled) return;
        setUser(userData);
        setWallets(userData.investorType === 'retail' ? [] : DEMO_WALLETS);
        setIsDemoInvestor(true);
      } catch (error) {
        console.error('加载用户失败:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [authLoading, authUser, currentRole, isAuthenticated]);

  const handleAddWallet = async () => {
    if (!selectedRWAProject) {
      setAddError('请选择要添加到的RWA项目');
      return;
    }
    if (!walletAddress || !walletAddress.startsWith('0x')) {
      setAddError('请输入有效的钱包地址（以 0x 开头）');
      return;
    }
    setAddingWallet(true);
    setAddError(null);
    try {
      await new Promise(resolve => setTimeout(resolve, 1500));
      const rwaProducts = getProductsForInvestor();
      const selectedProduct = rwaProducts.find(p => p.id === selectedRWAProject);
      setAddSuccess(`钱包添加成功，已提交至「${selectedProduct?.name || 'RWA项目'}」发行方审核，预计1-3个工作日完成`);
      setWallets([...wallets, {
        id: 'wallet_' + Date.now(),
        address: walletAddress,
        chain: selectedChain,
        status: 'pending',
        addedAt: new Date().toISOString(),
        targetAssetId: selectedRWAProject,
        targetAssetName: selectedProduct?.name || '',
      }]);
      setWalletAddress('');
      setSelectedRWAProject('');
      setTimeout(() => { setShowAddWallet(false); setAddSuccess(null); }, 4000);
    } catch {
      setAddError('添加钱包时发生错误');
    } finally {
      setAddingWallet(false);
    }
  };

  const handleDeleteWalletClick = (wallet: WalletInfoWithWhitelist) => {
    if (wallet.status === 'verified') {
      // 已验证钱包不可删除
      return;
    }
    setDeleteConfirmWallet(wallet);
  };
  const confirmDeleteWallet = () => {
    if (deleteConfirmWallet) {
      setWallets(wallets.filter(w => w.id !== deleteConfirmWallet.id));
      setDeleteConfirmWallet(null);
    }
  };
  const handleTerminateSession = (sessionId: string) => setSessions(sessions.filter(s => s.id !== sessionId));
  const handleTerminateAllSessions = () => { setSessions(sessions.filter(s => s.current)); setShowSessionsModal(false); };
  const handleNotificationChange = (id: string, type: 'email' | 'push', value: boolean) => {
    setNotifications(notifications.map(n => n.id === id ? { ...n, [type]: value } : n));
  };
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setAvatarPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };


  const handleLogout = () => { logout(); window.location.href = '/'; };
  const formatAddress = (address: string) => `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;

  const verifiedWallets = wallets.filter(w => w.status === 'verified');
  const pendingWallets = wallets.filter(w => w.status === 'pending');
  const rejectedWallets = wallets.filter(w => w.status === 'rejected');
  const heldProductIds = user?.investorType === 'retail' || !isDemoInvestor ? [] : HELD_PRODUCT_IDS;

  const navItems = [
    { id: 'profile', label: '用户中心', icon: User, description: '头像、基本信息' },
    { id: 'certification', label: '认证与测评', icon: FileCheck2, description: 'KYC/KYB/风险测评' },
    { id: 'documents', label: '协议与文件', icon: FileText, description: '协议、签名、证明' },
    { id: 'wallets', label: '钱包管理', icon: Wallet, description: '链上钱包白名单' },
    { id: 'security', label: '安全设置', icon: Shield, description: '密码、双因素认证' },
    { id: 'notifications', label: '通知设置', icon: Bell, description: '消息推送偏好' },
  ];

  const currentNav = navItems.find(n => n.id === activeNav);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && navItems.some((item) => item.id === tab)) {
      setActiveNav(tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-6">
            <div className="h-8 w-32 bg-gray-200 rounded"></div>
            <div className="flex gap-6">
              <div className="w-72 h-96 bg-gray-200 rounded-2xl"></div>
              <div className="flex-1 h-96 bg-gray-200 rounded-2xl"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) return <div className="text-center py-16"><h2 className="text-xl font-semibold">用户不存在</h2></div>;

  const isRetailInvestor = user.investorType === 'retail';
  const isInstitutionalInvestor = user.investorType === 'institutional';
  const investorTypeLabel = isInstitutionalInvestor ? '机构投资者' : user.investorType === 'accredited' ? '合格投资者' : '普通投资者';
  const certificationLevel = isInstitutionalInvestor ? 'KYB Verified' : user.investorType === 'accredited' ? 'KYC Level 2' : '未认证';
  const investorDocumentItems = getInvestorDocumentItems(user, isDemoInvestor ? currentRole : null);
  const documentSummaryCards = [
    {
      label: '认证资料',
      count: investorDocumentItems.filter((item) => item.category.includes('认证')).length,
      value: isInstitutionalInvestor ? 'KYB / UBO / 董事KYC' : 'KYC / 资产证明',
    },
    {
      label: '测评文件',
      count: investorDocumentItems.filter((item) => item.category.includes('测评')).length,
      value: '风险测评 / RWA知识测评',
    },
    {
      label: '投资协议',
      count: investorDocumentItems.filter((item) => item.category.includes('协议')).length,
      value: '认购协议书 / 份额确认书',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span className="text-gray-900 font-medium">{currentNav?.label}</span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        <div className="flex gap-6">
          {/* Left Sidebar */}
          <div className="w-72 shrink-0">
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden sticky top-6">
              {/* User Info */}
              <div className="p-5 bg-gradient-to-r from-blue-600 to-blue-700">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-white font-bold text-lg">
                    {user.name.split(' ').map((n: string) => n[0]).join('')}
                  </div>
                  <div className="text-white">
                    <div className="font-semibold">{user.name}</div>
                    <div className="text-sm text-white/70">{user.email}</div>
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <div className="p-3">
                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setActiveNav(item.id)}
                        className={cn(
                          "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200 group",
                          activeNav === item.id
                            ? "bg-blue-50 text-blue-700"
                            : "text-gray-600 hover:bg-gray-50"
                        )}
                      >
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                          activeNav === item.id ? "bg-blue-100" : "bg-gray-100 group-hover:bg-gray-200"
                        )}>
                          <Icon className={cn("h-5 w-5", activeNav === item.id ? "text-blue-600" : "text-gray-500")} />
                        </div>
                        <div>
                          <div className="font-medium text-sm">{item.label}</div>
                          <div className="text-xs text-gray-400">{item.description}</div>
                        </div>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Logout */}
              <div className="p-3 border-t border-gray-100">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-red-600 hover:bg-red-50 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-50">
                    <LogOut className="h-5 w-5" />
                  </div>
                  <div className="font-medium text-sm">退出登录</div>
                </button>
              </div>
            </div>
          </div>

          {/* Right Content */}
          <div className="flex-1 min-w-0">
            {/* Profile Section */}
            {activeNav === 'profile' && (
              <div className="space-y-6">
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <User className="h-5 w-5 text-blue-600" />
                      用户资料
                    </CardTitle>
                    <CardDescription>管理您的个人信息和投资者状态</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* UID Identity Card */}
                    <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-xl p-5 border border-primary/20">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Shield className="h-5 w-5 text-primary" />
                          <h4 className="font-semibold">UID 用户身份</h4>
                        </div>
                        <Badge variant="outline" className="text-primary">已验证</Badge>
                      </div>
                      <div className="bg-background/80 rounded-lg p-3 font-mono text-sm break-all">
                        UID-RWA-{user.investorType === 'accredited' ? 'ACC' : user.investorType === 'institutional' ? 'INST' : 'RET'}-{(user.id?.substring(0, 8) || 'A1B2C3D4').toUpperCase()}
                      </div>
                      <div className="grid grid-cols-3 gap-3 mt-3 text-xs">
                        <div className="bg-background/80 rounded p-2">
                          <span className="text-muted-foreground">认证级别</span>
                          <p className="font-medium mt-0.5">{certificationLevel}</p>
                        </div>
                        <div className="bg-background/80 rounded p-2">
                          <span className="text-muted-foreground">签发时间</span>
                          <p className="font-medium mt-0.5">2024-01-15</p>
                        </div>
                        <div className="bg-background/80 rounded p-2">
                          <span className="text-muted-foreground">有效期至</span>
                          <p className="font-medium mt-0.5">2026-01-15</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="relative">
                        <div className="h-24 w-24 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white text-3xl font-bold overflow-hidden">
                          {avatarPreview ? <img src={avatarPreview} alt="" className="w-full h-full object-cover" /> : user.name.split(' ').map((n: string) => n[0]).join('')}
                        </div>
                        <label className="absolute bottom-0 right-0 h-8 w-8 bg-white border border-gray-200 rounded-full flex items-center justify-center cursor-pointer shadow-sm hover:bg-gray-50">
                          <Camera className="h-4 w-4 text-gray-600" />
                          <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                        </label>
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">{user.name}</h3>
                        <p className="text-sm text-gray-500">{user.email}</p>
                        <p className="text-xs text-gray-400 mt-1">支持 JPG、PNG，最大 2MB</p>
                      </div>
                    </div>
                    <Separator />
                    <div className="grid md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label>姓名</Label>
                        <Input defaultValue={user.name} />
                      </div>
                      <div className="space-y-2">
                        <Label>电子邮箱</Label>
                        <Input type="email" defaultValue={user.email} />
                      </div>
                      <div className="space-y-2">
                        <Label>手机号码</Label>
                        <Input defaultValue={user.phone} />
                      </div>
                      <div className="space-y-2">
                        <Label>国家/地区</Label>
                        <Input defaultValue={user.country} />
                      </div>
                    </div>
                    <Separator />
                    <div className="bg-slate-50 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium text-gray-900">投资者类型</h4>
                          <p className="text-sm text-gray-500 mt-1">您的认证分类决定了投资限额</p>
                        </div>
                        <Badge className={cn(
                          user.investorType === 'accredited' ? 'bg-green-100 text-green-700' :
                          user.investorType === 'institutional' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-700'
                        )}>
                          {investorTypeLabel}
                        </Badge>
                      </div>
                    </div>
                    {isInstitutionalInvestor && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-5">
                        <div className="flex items-center gap-2 mb-4">
                          <Building2 className="h-5 w-5 text-blue-600" />
                          <h4 className="font-semibold text-gray-900">企业资料（KYB）</h4>
                          <Badge variant="outline" className="text-blue-600">机构投资者认证信息</Badge>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">企业名称</p>
                            <p className="mt-1 text-sm font-medium text-gray-900">{authUser?.companyName || '待补充'}</p>
                          </div>
                          <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">企业注册号</p>
                            <p className="mt-1 text-sm font-medium text-gray-900">{authUser?.companyRegistrationNumber || '待补充'}</p>
                          </div>
                          <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">企业属地</p>
                            <p className="mt-1 text-sm font-medium text-gray-900">{authUser?.companyJurisdiction || '待补充'}</p>
                          </div>
                          <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">企业地址</p>
                            <p className="mt-1 text-sm font-medium text-gray-900">{authUser?.companyAddress || '待补充'}</p>
                          </div>
                          <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">联系人</p>
                            <p className="mt-1 text-sm font-medium text-gray-900">{authUser?.contactName || '待补充'}</p>
                          </div>
                          <div className="rounded-lg bg-white p-3">
                            <p className="text-xs text-gray-500">联系电话</p>
                            <p className="mt-1 text-sm font-medium text-gray-900">{authUser?.contactPhone || '待补充'}</p>
                          </div>
                          <div className="rounded-lg bg-white p-3 md:col-span-2">
                            <p className="text-xs text-gray-500">联系邮箱</p>
                            <p className="mt-1 text-sm font-medium text-gray-900">{authUser?.contactEmail || '待补充'}</p>
                          </div>
                        </div>
                        <p className="mt-3 text-xs text-gray-500">
                          企业资料在 KYB 认证流程中提交，如需更新请前往
                          <Link href="/auth/investor/kyc" className="ml-1 font-medium text-blue-600 underline underline-offset-2">认证中心</Link>
                          重新提交。
                        </p>
                      </div>
                    )}
                    {isRetailInvestor && (
                      <Alert className="bg-amber-50 border-amber-200">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        <AlertDescription className="text-amber-800">
                          当前为普通投资者账户，可浏览 RWA 产品和维护资料；发起认购前需要完成 KYC 与资产认证，升级为合格投资者。
                          <Link href="/auth/investor/upgrade" className="ml-2 font-medium text-amber-900 underline underline-offset-2">去升级</Link>
                        </AlertDescription>
                      </Alert>
                    )}
                    <div className="flex justify-end gap-3">
                      <Button variant="outline">取消</Button>
                      <Button className="bg-blue-600 hover:bg-blue-700">保存修改</Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Certification & Assessment Section */}
            {activeNav === 'certification' && (
              <div className="space-y-6">
                {isRetailInvestor && (
                  <>
                    <Alert className="bg-amber-50 border-amber-200">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      <AlertDescription className="text-amber-800">
                        普通投资者注册后不强制 KYC 和资产认证，因此当前账户暂不能参与认购。请按认购弹框提示完成 KYC、资产证明和风险测评后升级。
                      </AlertDescription>
                    </Alert>
                    <Card className="border-0 shadow-lg">
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center gap-2">
                          <ShieldAlert className="h-5 w-5 text-amber-600" />
                          普通投资者准入状态
                        </CardTitle>
                        <CardDescription>浏览型账户，不展示持仓与白名单钱包</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid gap-3 md:grid-cols-3">
                          <div className="rounded-xl bg-gray-50 p-4">
                            <p className="text-xs text-gray-500">当前身份</p>
                            <p className="mt-1 font-semibold text-gray-900">普通投资者</p>
                          </div>
                          <div className="rounded-xl bg-gray-50 p-4">
                            <p className="text-xs text-gray-500">认证状态</p>
                            <p className="mt-1 font-semibold text-amber-700">未认证</p>
                          </div>
                          <div className="rounded-xl bg-gray-50 p-4">
                            <p className="text-xs text-gray-500">认购权限</p>
                            <p className="mt-1 font-semibold text-red-600">暂不可认购</p>
                          </div>
                        </div>
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                          <p className="text-sm font-medium text-amber-900">升级为合格投资者后可解锁</p>
                          <div className="mt-3 grid gap-2 text-sm text-amber-800 md:grid-cols-2">
                            {['基础 KYC：身份证件、人脸识别、地址证明', '资产认证：银行资产、投资账户或收入证明', '风险承受能力测评与 RWA 知识测评', '认购、持仓、分红领取和白名单钱包管理'].map((item) => (
                              <div key={item} className="flex items-start gap-2 rounded-lg bg-white/70 p-2">
                                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{item}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <Button className="w-full bg-blue-600 hover:bg-blue-700" asChild>
                          <Link href="/auth/investor/upgrade">
                            <Trophy className="mr-2 h-4 w-4" />
                            去完成 KYC 与资产认证
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  </>
                )}
                {!isRetailInvestor && (
                <>
                {/* Overview Alert */}
                {(() => {
                  const now = new Date();
                  const kycExpiry = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kycExpiresAt', '2025-08-15'));
                  const riskExpiry = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'riskAssessmentExpiresAt', '2025-07-01'));
                  const kybExpiry = user.investorType === 'institutional' ? new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kybExpiresAt', '2025-06-01')) : null;
                  const hasExpired = kycExpiry < now || riskExpiry < now || (kybExpiry && kybExpiry < now);
                  const hasExpiring = !hasExpired && (
                    (kycExpiry.getTime() - now.getTime()) < 30 * 24 * 60 * 60 * 1000 ||
                    (riskExpiry.getTime() - now.getTime()) < 30 * 24 * 60 * 60 * 1000 ||
                    (kybExpiry && (kybExpiry.getTime() - now.getTime()) < 30 * 24 * 60 * 60 * 1000)
                  );
                  if (hasExpired) {
                    return (
                      <Alert className="bg-red-50 border-red-200">
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                        <AlertDescription className="text-red-800">
                          您的部分认证或测评已过期，请及时更新以免影响投资操作。过期期间将无法进行认购、赎回等交易。
                        </AlertDescription>
                      </Alert>
                    );
                  }
                  if (hasExpiring) {
                    return (
                      <Alert className="bg-amber-50 border-amber-200">
                        <Clock className="h-4 w-4 text-amber-600" />
                        <AlertDescription className="text-amber-800">
                          您的部分认证或测评即将过期，请提前安排更新以避免影响投资操作。
                        </AlertDescription>
                      </Alert>
                    );
                  }
                  return (
                    <Alert className="bg-green-50 border-green-200">
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-800">
                        您的所有认证和测评均处于有效期内，可正常进行投资操作。
                      </AlertDescription>
                    </Alert>
                  );
                })()}

                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileCheck2 className="h-5 w-5 text-blue-600" />
                      认证步骤审核状态
                    </CardTitle>
                    <CardDescription>管理后台逐项审核 KYC/KYB、资产证明、风险测评、RWA 测评和签署文件；被驳回步骤可单独补正。</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {buildCertificationSteps(authUser?.role === 'investor' ? authUser : null, user).map((step) => {
                      const meta = reviewStepStatusMeta[step.status];
                      const StatusIcon = meta.icon;
                      const isRejected = step.status === 'rejected';
                      const stepHref = buildInvestorKycHref({
                        target: getInvestorKycTarget(user.investorType),
                        status: isRejected ? 'rejected' : 'expired',
                        step: step.key,
                        redirect: '/investor/settings?tab=certification',
                      });
                      return (
                        <div key={step.key} className={cn(
                          'rounded-xl border p-4',
                          isRejected ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'
                        )}>
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div className="flex gap-3">
                              <div className={cn(
                                'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                                isRejected ? 'bg-red-100' : step.status === 'approved' ? 'bg-emerald-100' : 'bg-amber-100'
                              )}>
                                <StatusIcon className={cn(
                                  'h-5 w-5',
                                  isRejected ? 'text-red-600' : step.status === 'approved' ? 'text-emerald-600' : 'text-amber-600'
                                )} />
                              </div>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-semibold text-gray-900">{step.label}</p>
                                  <Badge className={meta.className}>{meta.label}</Badge>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  提交时间：{step.submittedAt ? new Date(step.submittedAt).toLocaleString('zh-CN') : '待提交'}
                                  {step.reviewedAt ? ` · 审核时间：${new Date(step.reviewedAt).toLocaleString('zh-CN')}` : ''}
                                  {step.reviewer ? ` · 审核人：${step.reviewer}` : ''}
                                </p>
                                {step.comment && (
                                  <p className={cn('mt-2 rounded-lg p-3 text-sm', isRejected ? 'bg-white text-red-700' : 'bg-slate-50 text-slate-700')}>
                                    <span className="font-semibold">审核意见：</span>{step.comment}
                                  </p>
                                )}
                              </div>
                            </div>
                            {isRejected && (
                              <Button asChild size="sm" className="bg-red-600 hover:bg-red-700">
                                <Link href={stepHref}>
                                  <RefreshCw className="mr-2 h-4 w-4" />
                                  更新{step.label}
                                </Link>
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>

                {/* KYC Certification Card */}
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-blue-600" />
                      KYC 身份认证
                    </CardTitle>
                    <CardDescription>您的身份认证状态与有效期信息</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {(() => {
                      const now = new Date();
                      const kycExpiry = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kycExpiresAt', '2025-08-15'));
                      const isExpired = kycExpiry < now;
                      const daysLeft = Math.ceil((kycExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                      const isExpiring = !isExpired && daysLeft <= 30;
                      const totalDays = 365; // KYC有效期1年
                      const kycVerifiedAt = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kycVerifiedAt', '2024-08-15'));
                      const elapsedDays = Math.max(0, Math.ceil((now.getTime() - kycVerifiedAt.getTime()) / (1000 * 60 * 60 * 24)));
                      const progressValue = isExpired ? 100 : Math.min(100, Math.round((elapsedDays / totalDays) * 100));

                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "w-12 h-12 rounded-xl flex items-center justify-center",
                                isExpired ? "bg-red-100" : isExpiring ? "bg-amber-100" : "bg-green-100"
                              )}>
                                {isExpired ? (
                                  <XCircle className="h-6 w-6 text-red-600" />
                                ) : isExpiring ? (
                                  <AlertTriangle className="h-6 w-6 text-amber-600" />
                                ) : (
                                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                                )}
                              </div>
                              <div>
                                <div className="font-medium">
                                  {user.investorType === 'accredited' ? '合格投资者 KYC 认证' : user.investorType === 'institutional' ? '机构投资者 KYC 认证' : '普通投资者 KYC 认证'}
                                </div>
                                <div className="text-sm text-gray-500 mt-0.5">
                                  {isExpired ? '已过期' : isExpiring ? `即将过期（剩余 ${daysLeft} 天）` : `有效期剩余 ${daysLeft} 天`}
                                </div>
                              </div>
                            </div>
                            <Badge className={cn(
                              isExpired ? "bg-red-100 text-red-700" : isExpiring ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
                            )}>
                              {isExpired ? '已过期' : isExpiring ? '即将过期' : '有效'}
                            </Badge>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-gray-500">有效期进度</span>
                              <span className={cn(
                                "font-medium",
                                isExpired ? "text-red-600" : isExpiring ? "text-amber-600" : "text-green-600"
                              )}>
                                {isExpired ? '已超出有效期' : `${progressValue}%`}
                              </span>
                            </div>
                            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all",
                                    isExpired ? "bg-red-500" : isExpiring ? "bg-amber-500" : "bg-green-500"
                                  )}
                                  style={{ width: `${progressValue}%` }}
                                />
                              </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
                            <div>
                              <span className="text-xs text-gray-500">认证类型</span>
                              <p className="font-medium text-sm mt-1">
                                {user.investorType === 'accredited' ? '合格投资者认证 (Level 2)' : user.investorType === 'institutional' ? '机构投资者认证 (KYB)' : '基础身份认证 (Level 1)'}
                              </p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-500">认证状态</span>
                              <p className="font-medium text-sm mt-1">{String(user.kycStatus) === 'basic_verified' ? '基础已认证' : String(user.kycStatus) === 'accredited_verified' ? '合格已认证' : String(user.kycStatus) === 'kyb_verified' ? '企业已认证' : '已认证'}</p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-500">认证时间</span>
                              <p className="font-medium text-sm mt-1">{getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kycVerifiedAt', '2024-08-15')}</p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-500">有效期至</span>
                              <p className={cn("font-medium text-sm mt-1", isExpired ? "text-red-600" : isExpiring ? "text-amber-600" : "")}>{getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kycExpiresAt', '2025-08-15')}</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
                            <div>
                              <span className="text-xs text-gray-500">认证文件</span>
                              <div className="mt-1 space-y-1">
                                <button
                                  onClick={() => setPreviewMaterial({ label: '身份证件', fileName: 'id_card_front_back.jpg', status: 'verified', statusLabel: '已验证', description: '身份证正反面照片，用于身份认证。' })}
                                  className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                  <span>身份证件</span>
                                  <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                </button>
                                <button
                                  onClick={() => setPreviewMaterial({ label: '人脸识别', fileName: 'face_verification.jpg', status: 'verified', statusLabel: '已验证', description: '人脸识别验证记录，用于活体检测。' })}
                                  className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                  <span>人脸识别</span>
                                  <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                </button>
                                <button
                                  onClick={() => setPreviewMaterial({ label: '地址证明', fileName: 'address_proof.pdf', status: 'verified', statusLabel: '已验证', description: '3 个月内的水电煤气账单或银行账单，用于地址验证。' })}
                                  className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                  <span>地址证明</span>
                                  <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                </button>
                              </div>
                            </div>
                            {user.investorType === 'accredited' && (
                              <div>
                                <span className="text-xs text-gray-500">合格投资者附加文件</span>
                                <div className="mt-1 space-y-1">
                                  <button
                                    onClick={() => setPreviewMaterial({ label: '资产证明', fileName: 'asset_proof.pdf', status: 'verified', statusLabel: '已验证', description: '银行资产证明或投资账户余额证明。' })}
                                    className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                    <span>资产证明</span>
                                    <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                  </button>
                                  <button
                                    onClick={() => setPreviewMaterial({ label: '收入证明', fileName: 'income_proof.pdf', status: 'verified', statusLabel: '已验证', description: '工资单、税单或会计师出具的收入证明。' })}
                                    className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                    <span>收入证明</span>
                                    <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                  </button>
                                </div>
                              </div>
                            )}
                            {user.investorType === 'institutional' && (
                              <div>
                                <span className="text-xs text-gray-500">KYB 企业认证文件</span>
                                <div className="mt-1 space-y-1">
                                  <button
                                    onClick={() => setPreviewMaterial({ label: '公司注册证书', fileName: 'company_registration_cert.pdf', status: 'verified', statusLabel: '已验证', description: '公司注册证书或营业执照副本。' })}
                                    className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                    <span>公司注册证书</span>
                                    <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                  </button>
                                  <button
                                    onClick={() => setPreviewMaterial({ label: '公司章程', fileName: 'articles_of_association.pdf', status: 'verified', statusLabel: '已验证', description: '公司章程文件。' })}
                                    className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                    <span>公司章程</span>
                                    <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                  </button>
                                  <button
                                    onClick={() => setPreviewMaterial({ label: '持股结构图', fileName: 'shareholding_chart.pdf', status: 'verified', statusLabel: '已验证', description: '持股结构图，需标注 25% 以上股东信息。' })}
                                    className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                    <span>持股结构图</span>
                                    <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                  </button>
                                  <button
                                    onClick={() => setPreviewMaterial({ label: '董事及UBO身份认证', fileName: 'director_ubo_id.pdf', status: 'verified', statusLabel: '已验证', description: '董事及最终受益人（UBO）身份证件及人脸验证记录。' })}
                                    className="flex w-full items-center gap-1.5 text-sm text-left hover:text-indigo-600 transition-colors"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                    <span>董事及UBO身份认证</span>
                                    <Eye className="ml-auto h-3.5 w-3.5 text-gray-400" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          {isExpired && (
                            <Link href={buildInvestorKycHref({ target: 'accredited', status: 'expired', step: 'kyc', redirect: '/investor/settings?tab=certification' })} className="block">
                              <Button className="w-full bg-red-600 hover:bg-red-700">
                                <RefreshCw className="h-4 w-4 mr-2" />
                                KYC 认证已过期，点击重新认证
                              </Button>
                            </Link>
                          )}
                          {isExpiring && (
                            <Link href={buildInvestorKycHref({ target: 'accredited', status: 'expired', step: 'kyc', redirect: '/investor/settings?tab=certification' })} className="block">
                              <Button variant="outline" className="w-full border-amber-300 text-amber-700 hover:bg-amber-50">
                                <RefreshCw className="h-4 w-4 mr-2" />
                                KYC 认证即将过期，提前更新
                              </Button>
                            </Link>
                          )}
                        </>
                      );
                    })()}
                  </CardContent>
                </Card>
                </>
                )}

                {/* KYB Certification Card - Only for Institutional */}
                {user.investorType === 'institutional' && (
                  <Card className="border-0 shadow-lg">
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Shield className="h-5 w-5 text-blue-600" />
                        KYB 企业认证
                      </CardTitle>
                      <CardDescription>机构投资者企业认证状态与有效期</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {(() => {
                        const now = new Date();
                        const kybExpiry = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kybExpiresAt', '2025-06-01'));
                        const isExpired = kybExpiry < now;
                        const daysLeft = Math.ceil((kybExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                        const isExpiring = !isExpired && daysLeft <= 30;
                        const totalDays = 365;
                        const kybVerifiedAt = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kybVerifiedAt', '2024-06-01'));
                        const elapsedDays = Math.max(0, Math.ceil((now.getTime() - kybVerifiedAt.getTime()) / (1000 * 60 * 60 * 24)));
                        const progressValue = isExpired ? 100 : Math.min(100, Math.round((elapsedDays / totalDays) * 100));

                        return (
                          <>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={cn(
                                  "w-12 h-12 rounded-xl flex items-center justify-center",
                                  isExpired ? "bg-red-100" : isExpiring ? "bg-amber-100" : "bg-green-100"
                                )}>
                                  {isExpired ? (
                                    <XCircle className="h-6 w-6 text-red-600" />
                                  ) : isExpiring ? (
                                    <AlertTriangle className="h-6 w-6 text-amber-600" />
                                  ) : (
                                    <CheckCircle2 className="h-6 w-6 text-green-600" />
                                  )}
                                </div>
                                <div>
                                  <div className="font-medium">KYB 企业认证</div>
                                  <div className="text-sm text-gray-500 mt-0.5">
                                    {isExpired ? '已过期' : isExpiring ? `即将过期（剩余 ${daysLeft} 天）` : `有效期剩余 ${daysLeft} 天`}
                                  </div>
                                </div>
                              </div>
                              <Badge className={cn(
                                isExpired ? "bg-red-100 text-red-700" : isExpiring ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
                              )}>
                                {isExpired ? '已过期' : isExpiring ? '即将过期' : '有效'}
                              </Badge>
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-gray-500">有效期进度</span>
                                <span className={cn(
                                  "font-medium",
                                  isExpired ? "text-red-600" : isExpiring ? "text-amber-600" : "text-green-600"
                                )}>
                                  {isExpired ? '已超出有效期' : `${progressValue}%`}
                                </span>
                              </div>
                              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all",
                                    isExpired ? "bg-red-500" : isExpiring ? "bg-amber-500" : "bg-green-500"
                                  )}
                                  style={{ width: `${progressValue}%` }}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
                              <div>
                                <span className="text-xs text-gray-500">认证状态</span>
                                <p className="font-medium text-sm mt-1">企业已认证</p>
                              </div>
                              <div>
                                <span className="text-xs text-gray-500">认证时间</span>
                                <p className="font-medium text-sm mt-1">{getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kybVerifiedAt', '2024-06-01')}</p>
                              </div>
                              <div>
                                <span className="text-xs text-gray-500">有效期至</span>
                                <p className={cn("font-medium text-sm mt-1", isExpired ? "text-red-600" : isExpiring ? "text-amber-600" : "")}>{getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'kybExpiresAt', '2025-06-01')}</p>
                              </div>
                              <div>
                                <span className="text-xs text-gray-500">认证编号</span>
                                <p className="font-medium text-sm mt-1 font-mono">KYB-2024-00158</p>
                              </div>
                            </div>

                            <div className="bg-gray-50 rounded-xl p-4">
                              <span className="text-xs text-gray-500">企业认证文件</span>
                              <div className="mt-2 grid grid-cols-2 gap-2">
                                {['公司注册证书', '公司章程', '公司地址证明', '持股结构图', '董事KYC认证', 'UBO实控人KYC', '授权签字人文件'].map((doc) => (
                                  <div key={doc} className="flex items-center gap-1.5 text-sm">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600 shrink-0" />
                                    <span>{doc}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-blue-900">机构投资者更新材料</p>
                                  <p className="mt-1 text-xs text-blue-700">
                                    KYB 过期后重新提交企业资料，适用于公司地址、UBO 持股结构、董事或授权签字人发生变化的场景。
                                  </p>
                                </div>
                                <Badge className="shrink-0 bg-blue-100 text-blue-700">待重新提交</Badge>
                              </div>
                              <div className="mt-3 grid gap-2 text-sm text-blue-900 md:grid-cols-2">
                                {[
                                  '2026 公司地址证明.pdf',
                                  'UBO 持股结构更新版.pdf',
                                  '新任董事 KYC 包.zip',
                                  '授权签字人董事会决议.pdf',
                                ].map((doc) => (
                                  <div key={doc} className="flex items-center gap-2 rounded-lg bg-white/75 p-2">
                                    <FileCheck2 className="h-4 w-4 shrink-0 text-blue-600" />
                                    <span>{doc}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {isExpired && (
                              <Link href={buildInvestorKycHref({ target: 'institutional', status: 'expired', step: 'kyb', redirect: '/investor/settings?tab=certification' })} className="block">
                                <Button className="w-full bg-red-600 hover:bg-red-700">
                                  <RefreshCw className="h-4 w-4 mr-2" />
                                  KYB 认证已过期，点击重新认证
                                </Button>
                              </Link>
                            )}
                            {isExpiring && (
                              <Link href={buildInvestorKycHref({ target: 'institutional', status: 'expired', step: 'kyb', redirect: '/investor/settings?tab=certification' })} className="block">
                                <Button variant="outline" className="w-full border-amber-300 text-amber-700 hover:bg-amber-50">
                                  <RefreshCw className="h-4 w-4 mr-2" />
                                  KYB 认证即将过期，提前更新
                                </Button>
                              </Link>
                            )}
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>
                )}

                {!isRetailInvestor && (
                <>
                {/* Risk Assessment Card */}
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <ShieldAlert className="h-5 w-5 text-blue-600" />
                      风险承受能力测评
                    </CardTitle>
                    <CardDescription>投资者风险偏好、投资经验与 RWA 知识评估</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {(() => {
                      const now = new Date();
                      const riskExpiry = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'riskAssessmentExpiresAt', '2025-07-01'));
                      const isExpired = riskExpiry < now;
                      const daysLeft = Math.ceil((riskExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                      const isExpiring = !isExpired && daysLeft <= 30;
                      const totalDays = 730; // 风险测评有效期2年
                      const riskVerifiedAt = new Date(getInvestorDate(authUser?.role === 'investor' ? authUser : null, 'riskAssessmentVerifiedAt', '2023-07-01'));
                      const elapsedDays = Math.max(0, Math.ceil((now.getTime() - riskVerifiedAt.getTime()) / (1000 * 60 * 60 * 24)));
                      const progressValue = isExpired ? 100 : Math.min(100, Math.round((elapsedDays / totalDays) * 100));

                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "w-12 h-12 rounded-xl flex items-center justify-center",
                                isExpired ? "bg-red-100" : isExpiring ? "bg-amber-100" : "bg-green-100"
                              )}>
                                {isExpired ? (
                                  <XCircle className="h-6 w-6 text-red-600" />
                                ) : isExpiring ? (
                                  <AlertTriangle className="h-6 w-6 text-amber-600" />
                                ) : (
                                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                                )}
                              </div>
                              <div>
                                <div className="font-medium">风险承受能力测评</div>
                                <div className="text-sm text-gray-500 mt-0.5">
                                  {isExpired ? '已过期' : isExpiring ? `即将过期（剩余 ${daysLeft} 天）` : `有效期剩余 ${daysLeft} 天`}
                                </div>
                              </div>
                            </div>
                            <Badge className={cn(
                              isExpired ? "bg-red-100 text-red-700" : isExpiring ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
                            )}>
                              {isExpired ? '已过期' : isExpiring ? '即将过期' : '有效'}
                            </Badge>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-gray-500">有效期进度</span>
                              <span className={cn(
                                "font-medium",
                                isExpired ? "text-red-600" : isExpiring ? "text-amber-600" : "text-green-600"
                              )}>
                                {isExpired ? '已超出有效期' : `${progressValue}%`}
                              </span>
                            </div>
                            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all",
                                    isExpired ? "bg-red-500" : isExpiring ? "bg-amber-500" : "bg-green-500"
                                  )}
                                  style={{ width: `${progressValue}%` }}
                                />
                              </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4 bg-gray-50 rounded-xl p-4">
                            <div>
                              <span className="text-xs text-gray-500">测评时间</span>
                              <p className="font-medium text-sm mt-1">2023-07-01</p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-500">有效期至</span>
                              <p className={cn("font-medium text-sm mt-1", isExpired ? "text-red-600" : isExpiring ? "text-amber-600" : "")}>2025-07-01</p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-500">风险确认书</span>
                              <p className="font-medium text-sm mt-1 flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                已签署
                              </p>
                            </div>
                            <div>
                              <span className="text-xs text-gray-500">测评编号</span>
                              <p className="font-medium text-sm mt-1 font-mono">RA-2023-00892</p>
                            </div>
                          </div>

                          {/* Assessment Details */}
                          <div className="space-y-4">
                            <h4 className="font-medium text-sm text-gray-700">测评详情</h4>

                            {/* Risk Tolerance */}
                            <div className="bg-gray-50 rounded-xl p-4">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
                                    <ShieldAlert className="h-4 w-4 text-orange-600" />
                                  </div>
                                  <span className="font-medium text-sm">风险承受能力</span>
                                </div>
                                <Badge className="bg-orange-100 text-orange-700">稳健型</Badge>
                              </div>
                              <div className="grid grid-cols-4 gap-2">
                                {['保守型', '稳健型', '进取型', '激进型'].map((level, idx) => (
                                  <div key={level} className={cn(
                                    "text-center py-2 rounded-lg text-xs font-medium",
                                    idx === 1 ? "bg-orange-100 text-orange-700 ring-2 ring-orange-300" : "bg-white text-gray-400"
                                  )}>
                                    {level}
                                  </div>
                                ))}
                              </div>
                              <p className="text-xs text-gray-500 mt-2">您倾向于在可控风险下追求适度收益，适合投资中低风险 RWA 产品。</p>
                            </div>

                            {/* Investment Experience */}
                            <div className="bg-gray-50 rounded-xl p-4">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                                    <Globe className="h-4 w-4 text-blue-600" />
                                  </div>
                                  <span className="font-medium text-sm">投资经验</span>
                                </div>
                                <Badge className="bg-blue-100 text-blue-700">丰富</Badge>
                              </div>
                              <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="flex items-center justify-between bg-white rounded-lg p-2.5">
                                  <span className="text-gray-500">股票投资</span>
                                  <span className="font-medium">5年以上</span>
                                </div>
                                <div className="flex items-center justify-between bg-white rounded-lg p-2.5">
                                  <span className="text-gray-500">债券投资</span>
                                  <span className="font-medium">3-5年</span>
                                </div>
                                <div className="flex items-center justify-between bg-white rounded-lg p-2.5">
                                  <span className="text-gray-500">基金投资</span>
                                  <span className="font-medium">5年以上</span>
                                </div>
                                <div className="flex items-center justify-between bg-white rounded-lg p-2.5">
                                  <span className="text-gray-500">数字资产</span>
                                  <span className="font-medium">1-3年</span>
                                </div>
                              </div>
                            </div>

                            {/* RWA Knowledge */}
                            <div className="bg-gray-50 rounded-xl p-4">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                                    <FileCheck2 className="h-4 w-4 text-purple-600" />
                                  </div>
                                  <span className="font-medium text-sm">RWA 知识评估</span>
                                </div>
                                <Badge className="bg-purple-100 text-purple-700">良好</Badge>
                              </div>
                              <div className="space-y-2">
                                {[
                                  { label: 'RWA 代币化基础概念', score: 90 },
                                  { label: '链上合规与监管框架', score: 75 },
                                  { label: '智能合约风险认知', score: 80 },
                                  { label: 'RWA 产品投资风险', score: 85 },
                                ].map((item) => (
                                  <div key={item.label} className="flex items-center gap-3">
                                    <span className="text-xs text-gray-500 w-36 shrink-0">{item.label}</span>
                                    <div className="flex-1 h-2 bg-white rounded-full overflow-hidden">
                                      <div
                                        className={cn(
                                          "h-full rounded-full",
                                          item.score >= 80 ? "bg-green-500" : item.score >= 60 ? "bg-amber-500" : "bg-red-500"
                                        )}
                                        style={{ width: `${item.score}%` }}
                                      />
                                    </div>
                                    <span className="text-xs font-medium w-8 text-right">{item.score}%</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Risk Confirmation */}
                            <div className="bg-gray-50 rounded-xl p-4">
                              <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                                    <FileCheck2 className="h-4 w-4 text-green-600" />
                                  </div>
                                  <span className="font-medium text-sm">风险确认书签署</span>
                                </div>
                                <Badge className="bg-green-100 text-green-700">已签署</Badge>
                              </div>
                              <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="flex items-center justify-between bg-white rounded-lg p-2.5">
                                  <span className="text-gray-500">签署时间</span>
                                  <span className="font-medium">2023-07-01</span>
                                </div>
                                <div className="flex items-center justify-between bg-white rounded-lg p-2.5">
                                  <span className="text-gray-500">签署方式</span>
                                  <span className="font-medium">手写签名</span>
                                </div>
                              </div>
                              <div className="mt-3 p-3 bg-white rounded-lg border border-gray-200">
                                <p className="text-xs text-gray-500 leading-relaxed">
                                  本人已充分了解 RWA 代币化产品的特殊风险，包括但不限于：底层资产价值波动风险、
                                  链上智能合约安全风险、流动性风险、监管政策变化风险等。本人确认自愿承担上述风险，
                                  并确认本次投资决策为自主判断。
                                </p>
                              </div>
                            </div>
                          </div>

                          {isExpired && (
                            <Link href="/auth/investor/risk-assessment" className="block">
                              <Button className="w-full bg-red-600 hover:bg-red-700">
                                <RefreshCw className="h-4 w-4 mr-2" />
                                风险测评已过期，点击重新测评
                              </Button>
                            </Link>
                          )}
                          {isExpiring && (
                            <Link href="/auth/investor/risk-assessment" className="block">
                              <Button variant="outline" className="w-full border-amber-300 text-amber-700 hover:bg-amber-50">
                                <RefreshCw className="h-4 w-4 mr-2" />
                                风险测评即将过期，提前更新
                              </Button>
                            </Link>
                          )}
                        </>
                      );
                    })()}
                  </CardContent>
                </Card>

                {/* Quick Actions Card */}
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <ArrowRight className="h-5 w-5 text-blue-600" />
                      快捷操作
                    </CardTitle>
                    <CardDescription>快速访问认证与测评相关页面</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3">
                      <Link href="/auth/investor/kyc">
                        <div className="p-4 rounded-xl border border-gray-200 hover:border-blue-300 hover:bg-blue-50/50 transition-colors cursor-pointer group">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                              <ShieldCheck className="h-5 w-5 text-blue-600" />
                            </div>
                            <div>
                              <div className="font-medium text-sm">KYC/KYB 认证</div>
                              <div className="text-xs text-gray-400">更新身份认证信息</div>
                            </div>
                          </div>
                        </div>
                      </Link>
                      <Link href="/auth/investor/risk-assessment">
                        <div className="p-4 rounded-xl border border-gray-200 hover:border-orange-300 hover:bg-orange-50/50 transition-colors cursor-pointer group">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center group-hover:bg-orange-200 transition-colors">
                              <ShieldAlert className="h-5 w-5 text-orange-600" />
                            </div>
                            <div>
                              <div className="font-medium text-sm">风险测评</div>
                              <div className="text-xs text-gray-400">重新进行风险评估</div>
                            </div>
                          </div>
                        </div>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
                </>
                )}
              </div>
            )}

            {/* Documents Section */}
            {activeNav === 'documents' && (
              <div className="space-y-6">
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileText className="h-5 w-5 text-blue-600" />
                      我的协议与文件
                    </CardTitle>
                    <CardDescription>
                      统一查看注册认证、风险测评、免责条款、认购协议书和份额确认书。
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isRetailInvestor ? (
                      <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white">
                          <FileText className="h-7 w-7 text-gray-400" />
                        </div>
                        <h4 className="mt-4 font-semibold text-gray-900">暂无投资协议</h4>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500">
                          普通投资者尚未完成 KYC 与资产认证，因此不会产生认购协议书、份额确认书和持仓文件。升级为合格投资者后，这里会展示完整文件归档。
                        </p>
                        <Button className="mt-5 bg-blue-600 hover:bg-blue-700" asChild>
                          <Link href="/auth/investor/upgrade">
                            <Trophy className="mr-2 h-4 w-4" />
                            去升级认证
                          </Link>
                        </Button>
                      </div>
	                    ) : (
	                      <div className="grid gap-3 md:grid-cols-3">
	                        {documentSummaryCards.map((item) => (
	                          <div key={item.label} className="rounded-xl bg-slate-50 p-4">
	                            <p className="text-xs text-gray-500">{item.label} · {item.count} 份</p>
	                            <p className="mt-1 text-sm font-semibold text-gray-900">{item.value}</p>
	                          </div>
	                        ))}
	                      </div>
	                    )}
                  </CardContent>
                </Card>
                  {!isRetailInvestor && (
                    <>
                      <DocumentCenterPanel limit={3} viewerRole="investor" />
                    </>
                  )}
                </div>
              )}

            {/* Wallets Section */}
            {activeNav === 'wallets' && (
              <div className="space-y-6">
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Wallet className="h-5 w-5 text-blue-600" />
                      白名单钱包管理
                    </CardTitle>
                    <CardDescription>管理您的区块链钱包地址</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {isRetailInvestor ? (
                      <Alert className="bg-amber-50 border-amber-200">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        <AlertDescription className="text-amber-800">
                          普通投资者暂无持仓和白名单钱包。完成 KYC 与资产认证并升级为合格投资者后，才可在认购流程中连接钱包并加入产品白名单。
                        </AlertDescription>
                      </Alert>
                    ) : (
                      <Alert className="bg-amber-50 border-amber-200">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        <AlertDescription className="text-amber-800">新钱包需审核通过后（1-3工作日）才能用于交易</AlertDescription>
                      </Alert>
                    )}

                    {isRetailInvestor && (
                      <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white">
                          <Wallet className="h-7 w-7 text-gray-400" />
                        </div>
                        <h4 className="mt-4 font-semibold text-gray-900">暂无白名单钱包</h4>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500">
                          普通投资者不会产生持仓，也不会展示已验证钱包。升级为合格投资者并完成认购后，这里会显示对应 RWA 产品的白名单钱包。
                        </p>
                        <Button className="mt-5 bg-blue-600 hover:bg-blue-700" asChild>
                          <Link href="/auth/investor/upgrade">
                            <Trophy className="mr-2 h-4 w-4" />
                            去完成 KYC 与资产认证
                          </Link>
                        </Button>
                      </div>
                    )}

                    {!isRetailInvestor && (
                    <>
                    {verifiedWallets.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-gray-900 flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 text-green-600" />已验证
                          </h4>
                          <Badge className="bg-green-100 text-green-700">{verifiedWallets.length}个</Badge>
                        </div>
                        {(verifiedWallets as WalletInfoWithWhitelist[]).map((wallet) => (
                          <div key={wallet.id} className="p-4 rounded-xl border border-green-200 bg-gradient-to-r from-green-50/50 to-white">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                                  {wallet.chain === 'ethereum' ? (
                                    <svg className="h-7 w-7" viewBox="0 0 256 417" fill="none"><path fill="#627EEA" d="M127.961 0l-2.795 9.5v275.668l2.795 2.79 127.962-75.638z"/><path fill="#627EEA" opacity="0.6" d="M127.962 0L0 212.32l127.962 75.639V154.158z"/></svg>
                                  ) : <Globe className="h-6 w-6 text-green-600" />}
                                </div>
                                <div>
                                  <p className="font-medium">{SUPPORTED_CHAINS.find(c => c.id === wallet.chain)?.name}</p>
                                  <div className="flex items-center gap-2">
                                    <code className="text-sm bg-white px-2 py-1 rounded border font-mono">{formatAddress(wallet.address)}</code>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(wallet.address)}><Copy className="h-3 w-3" /></Button>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge className="bg-green-100 text-green-700"><ShieldCheck className="h-3 w-3 mr-1" />已验证</Badge>
                                <Badge variant="outline" className="text-xs border-green-300 text-green-700">不可删除</Badge>
                              </div>
                            </div>
                            {/* RWA白名单关联 */}
                            {wallet.whitelistEntries && wallet.whitelistEntries.length > 0 && (
                              <div className="mt-3 pt-3 border-t border-green-100">
                                <p className="text-xs text-gray-500 mb-2">白名单关联的RWA产品：</p>
                                <div className="space-y-1.5">
                                  {wallet.whitelistEntries.map((entry, idx) => (
                                    <div key={idx} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-green-50">
                                      <div className="flex items-center gap-2">
                                        <Badge variant="secondary" className="text-xs bg-blue-50 text-blue-700">{entry.assetTicker}</Badge>
                                        <span className="text-sm text-gray-700">{entry.assetName}</span>
                                      </div>
                                      <Badge className={cn("text-xs", entry.status === 'active' ? "bg-green-50 text-green-700" : "bg-gray-100 text-gray-600")}>
                                        {entry.status === 'active' ? '白名单有效' : '已冻结'}
                                      </Badge>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {pendingWallets.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-gray-900 flex items-center gap-2">
                            <Clock className="h-4 w-4 text-amber-600" />待审核
                          </h4>
                          <Badge className="bg-amber-100 text-amber-700">{pendingWallets.length}个</Badge>
                        </div>
                        {pendingWallets.map((wallet) => (
                          <div key={wallet.id} className="p-4 rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50/50 to-white">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
                                  <Globe className="h-6 w-6 text-amber-600" />
                                </div>
                                <div>
                                  <p className="font-medium">{SUPPORTED_CHAINS.find(c => c.id === wallet.chain)?.name}</p>
                                  <div className="flex items-center gap-2">
                                    <code className="text-sm bg-white px-2 py-1 rounded border font-mono">{formatAddress(wallet.address)}</code>
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(wallet.address)}><Copy className="h-3 w-3" /></Button>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge className="bg-amber-100 text-amber-700"><Clock className="h-3 w-3 mr-1" />审核中</Badge>
                                <Button variant="ghost" size="icon" className="text-gray-400 hover:text-red-600 hover:bg-red-50" onClick={() => handleDeleteWalletClick(wallet as WalletInfoWithWhitelist)}><Trash2 className="h-4 w-4" /></Button>
                              </div>
                            </div>
                            {(wallet as WalletInfoWithWhitelist).targetAssetName && (
                              <div className="mt-2 flex items-center gap-2 text-sm text-amber-700 bg-amber-50/50 rounded-md px-3 py-1.5">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                <span>申请加入：<span className="font-medium">{(wallet as WalletInfoWithWhitelist).targetAssetName}</span> 白名单，等待发行方审核</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {rejectedWallets.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-gray-900 flex items-center gap-2">
                            <XCircle className="h-4 w-4 text-red-600" />已拒绝
                          </h4>
                          <Badge className="bg-red-100 text-red-700">{rejectedWallets.length}个</Badge>
                        </div>
                        {rejectedWallets.map((wallet) => (
                          <div key={wallet.id} className="flex items-center justify-between p-4 rounded-xl border border-red-200 bg-gradient-to-r from-red-50/50 to-white">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                                <XCircle className="h-6 w-6 text-red-400" />
                              </div>
                              <div>
                                <p className="font-medium">{SUPPORTED_CHAINS.find(c => c.id === wallet.chain)?.name}</p>
                                <div className="flex items-center gap-2">
                                  <code className="text-sm bg-white px-2 py-1 rounded border font-mono">{formatAddress(wallet.address)}</code>
                                </div>
                                {wallet.rejectedReason && <p className="text-xs text-red-600 mt-1"><ShieldAlert className="h-3 w-3 inline mr-1" />{wallet.rejectedReason}</p>}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge className="bg-red-100 text-red-700">已拒绝</Badge>
                              <Button variant="ghost" size="icon" className="text-gray-400 hover:text-red-600 hover:bg-red-50" onClick={() => handleDeleteWalletClick(wallet as WalletInfoWithWhitelist)}><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <Dialog open={showAddWallet} onOpenChange={setShowAddWallet}>
                      <DialogTrigger asChild>
                        <Button variant="outline" className="w-full gap-2 h-14 border-2 border-dashed text-gray-500 hover:text-gray-700">
                          <Plus className="h-5 w-5" />添加新钱包
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-md">
                        <DialogHeader>
                          <DialogTitle className="flex items-center gap-2"><Wallet className="h-5 w-5" />添加新钱包</DialogTitle>
                          <DialogDescription>为您已持仓的RWA项目添加新钱包，由对应发行方审核通过后加入白名单</DialogDescription>
                        </DialogHeader>
                        {addSuccess && <Alert className="bg-green-50 border-green-200"><CheckCircle2 className="h-4 w-4 text-green-600" /><AlertDescription className="text-green-800">{addSuccess}</AlertDescription></Alert>}
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label className="text-sm font-medium">选择RWA项目 <span className="text-red-500">*</span></Label>
                            <select
                              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                              value={selectedRWAProject}
                              onChange={(e) => { setSelectedRWAProject(e.target.value); setAddError(null); }}
                            >
                              <option value="">-- 请选择您已持仓的RWA项目 --</option>
                              {getProductsForInvestor().filter(p => heldProductIds.includes(p.id)).map((p) => (
                                <option key={p.id} value={p.id}>{p.name} ({p.ticker})</option>
                              ))}
                            </select>
                            <p className="text-xs text-muted-foreground">仅可选择您已持仓的RWA项目，新钱包将加入该项目的白名单</p>
                            {selectedRWAProject && (
                              <p className="text-xs text-muted-foreground">
                                提交后由「{getProductsForInvestor().find(p => p.id === selectedRWAProject)?.issuerName || '发行方'}」审核
                              </p>
                            )}
                          </div>
                          <div className="space-y-2">
                            <Label>选择链</Label>
                            <div className="grid grid-cols-2 gap-2">
                              {SUPPORTED_CHAINS.map((chain) => (
                                <Button key={chain.id} type="button" variant={selectedChain === chain.id ? 'default' : 'outline'} className={cn("justify-start gap-3 h-12", selectedChain === chain.id && "bg-blue-600")} onClick={() => setSelectedChain(chain.id)}>
                                  {chain.id === 'ethereum' ? <svg className="h-5 w-5" viewBox="0 0 256 417" fill="none"><path fill="#627EEA" d="M127.961 0l-2.795 9.5v275.668l2.795 2.79 127.962-75.638z"/></svg> : <Globe className="h-5 w-5" />}
                                  <span>{chain.name}</span>
                                </Button>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label>钱包地址</Label>
                            <Input placeholder="0x..." value={walletAddress} onChange={(e) => { setWalletAddress(e.target.value); setAddError(null); }} className="font-mono" />
                            {addError && <p className="text-sm text-red-600 flex items-center gap-1"><XCircle className="h-3 w-3" />{addError}</p>}
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => { setShowAddWallet(false); setSelectedRWAProject(''); }}>取消</Button>
                          <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleAddWallet} disabled={addingWallet || !walletAddress || !selectedRWAProject}>
                            {addingWallet ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />提交中...</> : <><Plus className="h-4 w-4 mr-2" />提交审核</>}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>

                    <div className="bg-slate-50 rounded-lg p-4">
                      <h4 className="font-medium text-gray-900 mb-2">使用说明</h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        <li>1. 添加新钱包时需选择要加入的RWA项目，由对应发行方审核</li>
                        <li>2. 每个已验证钱包关联了对应RWA产品的白名单，不可删除</li>
                        <li>3. 待审核和已拒绝的钱包可以删除</li>
                        <li>4. 审核通过后，钱包地址将自动加入该RWA项目的白名单</li>
                        <li>5. 每个RWA项目有独立的白名单列表，由发行方管理</li>
                      </ul>
                    </div>
                    </>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Security Section */}
            {activeNav === 'security' && (
              <div className="space-y-6">
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Smartphone className="h-5 w-5 text-blue-600" />
                      双因素认证
                    </CardTitle>
                    <CardDescription>为账户添加额外的安全保护</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <TwoFactorAuthSettings 
                      enabled={twoFAEnabled} 
                      onEnabledChange={setTwoFAEnabled} 
                      email={user?.email} 
                    />
                    <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-gray-100">
                          <Mail className="h-6 w-6 text-gray-400" />
                        </div>
                        <div>
                          <p className="font-medium">邮箱验证</p>
                          <p className="text-sm text-gray-500">通过邮箱接收验证码</p>
                        </div>
                      </div>
                      <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />已启用</Badge>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Key className="h-5 w-5 text-blue-600" />
                      密码设置
                    </CardTitle>
                    <CardDescription>更新账户密码</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">账户密码</p>
                        <p className="text-sm text-gray-500">上次修改于 30 天前</p>
                      </div>
                      <Button variant="outline" onClick={() => setShowPasswordModal(true)}>修改密码</Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Monitor className="h-5 w-5 text-blue-600" />
                      活跃会话
                    </CardTitle>
                    <CardDescription>管理活跃登录会话</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {sessions.map((session) => (
                      <div key={session.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                            <Monitor className="h-5 w-5 text-blue-600" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{session.device}</p>
                              {session.current && <Badge className="bg-blue-100 text-blue-700 text-xs">当前设备</Badge>}
                            </div>
                            <p className="text-sm text-gray-500">{session.browser} · {session.location}</p>
                          </div>
                        </div>
                        {!session.current && <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => handleTerminateSession(session.id)}>终止</Button>}
                      </div>
                    ))}
                    <Button variant="outline" className="w-full" onClick={() => setShowSessionsModal(true)}>终止所有其他会话</Button>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-lg border-red-200">
                  <CardHeader className="bg-red-50 rounded-t-lg">
                    <CardTitle className="text-lg flex items-center gap-2 text-red-900">
                      <AlertTriangle className="h-5 w-5" />危险操作区
                    </CardTitle>
                    <CardDescription className="text-red-700">不可逆的操作</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-red-900">删除账户</p>
                        <p className="text-sm text-red-700">永久删除账户及所有数据</p>
                      </div>
                      <Button variant="destructive" onClick={() => setShowDeleteModal(true)}>删除账户</Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Notifications Section */}
            {activeNav === 'notifications' && (
              <div className="space-y-6">
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Bell className="h-5 w-5 text-blue-600" />
                      通知偏好设置
                    </CardTitle>
                    <CardDescription>选择通知接收方式</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="grid grid-cols-4 gap-4 pb-3 border-b">
                        <div className="col-span-2"></div>
                        <div className="text-center"><Mail className="h-4 w-4 mx-auto mb-1 text-gray-500" /><p className="text-xs text-gray-500">邮件</p></div>
                        <div className="text-center"><Smartphone className="h-4 w-4 mx-auto mb-1 text-gray-500" /><p className="text-xs text-gray-500">推送</p></div>
                      </div>
                      {notifications.map((n) => (
                        <div key={n.id} className="grid grid-cols-4 gap-4 py-3 items-center">
                          <div className="col-span-2">
                            <p className="font-medium">{n.label}</p>
                            <p className="text-sm text-gray-500">{n.description}</p>
                          </div>
                          <div className="flex justify-center"><Switch checked={n.email} onCheckedChange={(checked) => handleNotificationChange(n.id, 'email', checked)} /></div>
                          <div className="flex justify-center"><Switch checked={n.push} onCheckedChange={(checked) => handleNotificationChange(n.id, 'push', checked)} /></div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Mail className="h-5 w-5 text-blue-600" />
                      通知邮箱
                    </CardTitle>
                    <CardDescription>更新通知接收邮箱</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-4">
                      <Input type="email" defaultValue={user.email} className="max-w-md" />
                      <Button variant="outline">更新</Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      </div>

{/* Modals */}
{/* Delete Wallet Confirmation */}
      <Dialog open={!!deleteConfirmWallet} onOpenChange={(open) => { if (!open) setDeleteConfirmWallet(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              确认删除钱包
            </DialogTitle>
            <DialogDescription>
              {deleteConfirmWallet?.status === 'pending'
                ? '删除后需要重新提交钱包地址进行审核。确定要删除该待审核钱包吗？'
                : deleteConfirmWallet?.status === 'rejected'
                ? '删除已拒绝的钱包记录。确定要删除吗？'
                : '确定要删除该钱包吗？'}
            </DialogDescription>
          </DialogHeader>
          {deleteConfirmWallet && (
            <div className="bg-gray-50 rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">链</span>
                <span className="font-medium">{SUPPORTED_CHAINS.find(c => c.id === deleteConfirmWallet.chain)?.name}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">地址</span>
                <code className="text-xs font-mono bg-white px-2 py-1 rounded border">{formatAddress(deleteConfirmWallet.address)}</code>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">状态</span>
                <Badge className={deleteConfirmWallet.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}>
                  {deleteConfirmWallet.status === 'pending' ? '待审核' : '已拒绝'}
                </Badge>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmWallet(null)}>取消</Button>
            <Button variant="destructive" onClick={confirmDeleteWallet}>
              <Trash2 className="h-4 w-4 mr-2" />
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showPasswordModal} onOpenChange={setShowPasswordModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>修改密码</DialogTitle><DialogDescription>更新账户密码</DialogDescription></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>当前密码</Label>
              <div className="relative">
                <Input type={passwordVisible ? 'text' : 'password'} className="pr-10" />
                <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8" onClick={() => setPasswordVisible(!passwordVisible)}>
                  {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2"><Label>新密码</Label><Input type="password" /></div>
            <div className="space-y-2"><Label>确认新密码</Label><Input type="password" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPasswordModal(false)}>取消</Button>
            <Button className="bg-blue-600 hover:bg-blue-700">更新密码</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      <Dialog open={showSessionsModal} onOpenChange={setShowSessionsModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>终止所有会话</DialogTitle><DialogDescription>将使其他设备退出登录。</DialogDescription></DialogHeader>
          <div className="py-4">
            <Alert className="bg-amber-50 border-amber-200"><AlertTriangle className="h-4 w-4 text-amber-600" /><AlertDescription className="text-amber-800">当前设备保持登录状态。</AlertDescription></Alert>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSessionsModal(false)}>取消</Button>
            <Button variant="destructive" onClick={handleTerminateAllSessions}>终止所有会话</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="text-red-600">删除账户</DialogTitle><DialogDescription>此操作无法撤销。</DialogDescription></DialogHeader>
          <div className="py-4 space-y-4">
            <Alert className="bg-red-50 border-red-200"><AlertTriangle className="h-4 w-4 text-red-600" /><AlertDescription className="text-red-800">所有数据将被永久删除。</AlertDescription></Alert>
            <div className="space-y-2"><Label>输入 DELETE 确认</Label><Input placeholder="DELETE" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>取消</Button>
            <Button variant="destructive" disabled>删除账户</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MaterialPreviewDialog
        open={previewMaterial !== null}
        onOpenChange={(open) => !open && setPreviewMaterial(null)}
        material={previewMaterial}
      />
    </div>
  );
}
