'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Wallet,
  Loader2,
  CheckCircle2,
  Shield,
  Coins,
  Info,
  ChevronRight,
  Copy,
  Link2,
  FileText,
  AlertTriangle,
  LogIn,
  Trophy,
  PenLine,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { useAuth } from '@/contexts/auth-context';
import { getProductsForInvestor } from '@/lib/product-utils';
import { saveSubscriptionAgreementRecord } from '@/lib/subscription-agreements';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import { CrossPortalAssetStatusBar } from '@/components/common/cross-portal-asset-status-bar';

interface Asset {
  name: string;
  ticker: string;
  nav: number;
  navChange: number;
  minInvestment: number;
  annualReturn: number;
  chains: { id: string; name: string; currency: string }[];
  supportedCurrencies: string[];
}

const mockAssets: Record<string, Asset> = {
  '1': {
    name: 'Global Money Market Fund',
    ticker: 'ybGMMF',
    nav: 10.05,
    navChange: 0.05,
    minInvestment: 1000,
    annualReturn: 5.25,
    supportedCurrencies: ['USDC'],
    chains: [
      { id: 'ethereum', name: 'Ethereum', currency: 'USDC' },
      { id: 'polygon', name: 'Polygon', currency: 'USDC' },
    ],
  },
  '2': {
    name: 'US Treasury Bond Fund',
    ticker: 'ybUSTB',
    nav: 10.10,
    navChange: -0.02,
    minInvestment: 5000,
    annualReturn: 4.8,
    supportedCurrencies: ['USDC'],
    chains: [
      { id: 'arbitrum', name: 'Arbitrum', currency: 'USDC' },
      { id: 'ethereum', name: 'Ethereum', currency: 'USDC' },
    ],
  },
  '4': {
    name: 'Asia Growth Equity Fund',
    ticker: 'ybAGEF',
    nav: 12.50,
    navChange: 0.15,
    minInvestment: 10000,
    annualReturn: 12.5,
    supportedCurrencies: ['USDC'],
    chains: [
      { id: 'base', name: 'Base', currency: 'USDC' },
    ],
  },
};

function getSubscribableAsset(assetId: string): Asset {
  const product = getProductsForInvestor().find(item => item.id === assetId || item.code === assetId);
  if (!product) return mockAssets[assetId] || mockAssets['1'];

  return {
    name: product.name,
    ticker: product.ticker,
    nav: product.currentNav || 1,
    navChange: 0,
    minInvestment: product.minSubscription,
    annualReturn: product.annualReturn,
    supportedCurrencies: product.supportedCurrencies?.length ? product.supportedCurrencies : [product.currency || 'USDC'],
    chains: (product.chains || ['ethereum']).map(chain => ({
      id: chain,
      name: chain.charAt(0).toUpperCase() + chain.slice(1),
      currency: product.supportedCurrencies?.[0] || product.currency || 'USDC',
    })),
  };
}

// Wallet options for WalletConnect
const walletOptions = [
  { id: 'metamask', name: 'MetaMask', icon: '🦊' },
  { id: 'walletconnect', name: 'WalletConnect', icon: '🔗' },
  { id: 'coinbase', name: 'Coinbase Wallet', icon: '💰' },
  { id: 'phantom', name: 'Phantom', icon: '👻' },
];

export default function SubscribePage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isWalletConnected, wallet, connectWallet, investorType: demoInvestorType } = useDemoMode();
  const { user, isAuthenticated, isLoading } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('10000');
  const [agree, setAgree] = useState(true);
  const [selectedChain, setSelectedChain] = useState<string | null>('ethereum');
  const [selectedCurrency, setSelectedCurrency] = useState('USDC');
  const [showWalletPicker, setShowWalletPicker] = useState(false);
  const [showQualificationPrompt, setShowQualificationPrompt] = useState(false);
  const [subscribeResult, setSubscribeResult] = useState<{ txHash: string; tokenShares: number } | null>(null);
  const [multiSigApproved, setMultiSigApproved] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentChannel, setPaymentChannel] = useState<'extension' | 'mobile'>('extension');
  const [paymentStage, setPaymentStage] = useState<'ready' | 'wallet' | 'signing' | 'submitted'>('ready');
  const signatureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [hasAgreementSignature, setHasAgreementSignature] = useState(false);
  const [agreementAccepted, setAgreementAccepted] = useState(true);
  const [signedAt, setSignedAt] = useState('');
  const previousNeedsMultiSigRef = useRef<boolean | null>(null);

  const assetId = params.id as string;
  const asset = getSubscribableAsset(assetId);
  const demoFlag = searchParams.get('demo');
  const isDemoQualified = demoFlag === 'qualified';

  const investAmount = parseFloat(amount) || 0;
  const estimatedShares = investAmount / asset.nav;
  const estimatedReturn = investAmount * asset.annualReturn / 100;
  const selectedChainInfo = asset.chains.find(c => c.id === selectedChain);
  const selectedSupportedCurrency = selectedCurrency || asset.supportedCurrencies[0] || selectedChainInfo?.currency || 'USDC';
  const userInvestorType = user?.role === 'investor'
    ? user.investorType
    : isDemoQualified
      ? 'accredited'
      : demoInvestorType;
  const userKycStatus = user?.role === 'investor'
    ? user.kycStatus
    : isDemoQualified
      ? 'accredited_verified'
      : demoInvestorType === 'institutional'
        ? 'kyb_verified'
        : demoInvestorType === 'accredited'
          ? 'accredited_verified'
          : 'none';
  const hasQualifiedAccess = isDemoQualified || userKycStatus === 'accredited_verified' || userKycStatus === 'kyb_verified';
  const isRetailInvestor = userInvestorType === 'retail';
  const accessReason = !isAuthenticated && !demoInvestorType && !isDemoQualified
    ? '认购前需要先登录投资者账户。'
    : isRetailInvestor
      ? '当前是普通投资者身份。出于合规要求、投资者适当性、额度管理、风险测评和钱包白名单准入要求，需先升级为合格个人投资者或合格机构投资者。'
      : '当前账户尚未完成合格投资者认证，暂不能提交认购，请继续完成升级流程。';
  const qualificationUnlocks = [
    '解锁合格投资者可投产品与更高单笔额度',
    '完成风险测评、RWA 知识测评与风险认知书签署',
    '钱包地址可进入产品白名单并继续链上支付',
    '可查看合格投资者专属披露文件、协议与份额记录',
  ];
  const currentIdentityLabel = !isAuthenticated && !demoInvestorType && !isDemoQualified
    ? '游客'
    : userInvestorType === 'institutional'
      ? '合格机构投资者'
      : userInvestorType === 'accredited'
        ? '合格个人投资者'
        : '普通投资者';
  const currentStatusLabel = userKycStatus === 'kyb_verified'
    ? '机构认证通过'
    : userKycStatus === 'accredited_verified'
      ? '合格认证通过'
      : userKycStatus === 'kyb_pending' || userKycStatus === 'accredited_pending'
        ? '审核中'
      : '未认证';
  const eligibilityChecks = [
    {
      label: '投资者身份',
      passed: hasQualifiedAccess,
      detail: hasQualifiedAccess ? currentIdentityLabel : '需升级为合格个人或机构投资者',
    },
    {
      label: '最低认购金额',
      passed: investAmount >= asset.minInvestment,
      detail: `${selectedSupportedCurrency} ${asset.minInvestment.toLocaleString()} 起`,
    },
    {
      label: '协议签署',
      passed: hasAgreementSignature && agreementAccepted,
      detail: hasAgreementSignature ? '已手写签署' : '待阅读并签署认购协议',
    },
    {
      label: '钱包白名单',
      passed: isWalletConnected,
      detail: isWalletConnected ? '钱包已连接，模拟加入白名单' : '待连接钱包',
    },
  ];

  // Step 1: Read and sign subscription agreement
  // Step 2: Select chain & input amount (requires connected wallet)
  // Large amount: authorize -> pay
  // Small amount: pay directly
  const needsMultiSig = investAmount >= 10000;
  const subscribeSteps = needsMultiSig
    ? ['签署协议', '选择链与金额', '大额授权', '确认并支付', '认购成功']
    : ['签署协议', '选择链与金额', '确认并支付', '认购成功'];

  const selectStepNumber = 2;
  const authStepNumber = 3;
  const payStepNumber = needsMultiSig ? 4 : 3;
  const successStepNumber = needsMultiSig ? 5 : 4;

  useEffect(() => {
    if (!asset.chains.some(chain => chain.id === selectedChain)) {
      setSelectedChain(asset.chains[0]?.id || 'ethereum');
    }
  }, [asset.chains, selectedChain]);

  useEffect(() => {
    if (!asset.supportedCurrencies.length) return;
    if (!asset.supportedCurrencies.includes(selectedCurrency)) {
      setSelectedCurrency(asset.supportedCurrencies[0]);
    }
  }, [asset.supportedCurrencies, selectedCurrency]);

  useEffect(() => {
    if (previousNeedsMultiSigRef.current === null) {
      previousNeedsMultiSigRef.current = needsMultiSig;
      return;
    }
    if (previousNeedsMultiSigRef.current === needsMultiSig) return;
    previousNeedsMultiSigRef.current = needsMultiSig;
    // Reset flow state when amount crosses threshold
    setMultiSigApproved(false);
    setPaymentOpen(false);
    setPaymentStage('ready');
    setSubscribeResult(null);
    setStep(selectStepNumber);
  }, [needsMultiSig]);

  const paymentTitle = useMemo(() => {
    return paymentChannel === 'extension' ? '插件钱包确认支付' : '手机钱包确认支付';
  }, [paymentChannel]);

  const handleSubmit = async () => {
    if (!agree) {
      toast.error('请先确认认购条款');
      return;
    }
    if (investAmount < asset.minInvestment) {
      toast.error('认购金额低于最低门槛', {
        description: `当前产品最低认购金额为 ${selectedSupportedCurrency} ${asset.minInvestment.toLocaleString()}，请修改金额后继续。`,
      });
      setStep(selectStepNumber);
      return;
    }
    if (needsMultiSig && !multiSigApproved) {
      toast.info('当前认购金额需先完成多签授权', {
        description: '请先完成授权流程，再继续支付与签名。',
      });
      setStep(authStepNumber);
      return;
    }
    setPaymentStage('ready');
    setPaymentOpen(true);
    toast.success('已进入钱包确认步骤', {
      description: '请在模拟钱包中继续确认支付并签名。',
    });
  };

  const handleMultiSigApprove = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    setLoading(false);
    setMultiSigApproved(true);
    setStep(payStepNumber);
    toast.success('多签授权已完成', {
      description: '当前可继续进入钱包支付与签名流程。',
    });
  };

  const executeSubscription = async () => {
    setLoading(true);
    // Simulate transaction
    await new Promise(resolve => setTimeout(resolve, 2000));
    const txHash = '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const subscriptionId = `sub_${Date.now()}`;
    setSubscribeResult({ txHash, tokenShares: estimatedShares });
    saveSubscriptionAgreementRecord({
      id: `agreement_${Date.now()}`,
      subscriptionId,
      assetId,
      assetName: asset.name,
      assetCode: asset.ticker,
      investorId: user?.id || 'investor_demo',
      investorName: user?.name || (userInvestorType === 'institutional' ? '北京创新资本' : '王强'),
      investorType: userInvestorType === 'institutional' ? '合格机构投资者' : '合格个人投资者',
      walletAddress: wallet?.address || '0x8626...1199',
      chainId: selectedChainInfo?.id || selectedChain || 'ethereum',
      amount: investAmount,
      currency: selectedChainInfo?.currency || asset.chains[0]?.currency || 'USDC',
      nav: asset.nav,
      shares: estimatedShares,
      txHash,
      signedAt: signedAt || new Date().toLocaleString('zh-CN', { hour12: false }),
      completedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      preAgreementId: `PRE-${asset.ticker}-${Date.now()}`,
      shareAgreementId: `SHA-${asset.ticker}-${Date.now()}`,
      agreementBody: `投资者确认已充分阅读 ${asset.name} 的产品说明、风险披露、锁仓安排、分红及赎回规则，并理解 RWA 代币化产品可能存在底层资产估值波动、链上结算、智能合约、流动性和监管变化风险。投资者确认资金来源合法，已完成平台要求的 KYC/KYB、资产认证和风险测评，同意平台、持牌券商及管理后台留存本协议及认购份额协议书用于审计和合规核查。`,
      investorSignatureDataUrl: signatureCanvasRef.current?.toDataURL('image/png') || '',
      investorSignatoryName: user?.name || (userInvestorType === 'institutional' ? '机构授权签署人' : '投资者本人'),
      paymentMethod: paymentChannel,
      licensedInstitution: '香港虚拟资产服务有限公司',
      adminVisible: true,
    });
    setLoading(false);
    setStep(successStepNumber);
  };

  const runPaymentSimulation = async () => {
    setPaymentStage('wallet');
    toast.success(paymentChannel === 'extension' ? '已打开插件钱包确认' : '已发起手机钱包确认', {
      description: paymentChannel === 'extension' ? '请继续确认交易详情并完成签名。' : '请在手机钱包 App 中完成确认与签名。',
    });
    await new Promise(resolve => setTimeout(resolve, 900));
    setPaymentStage('signing');
    toast.success('钱包签名中', {
      description: '交易确认信息已发送至钱包，正在等待签名完成。',
    });
    await new Promise(resolve => setTimeout(resolve, 1100));
    setPaymentStage('submitted');
    setPaymentOpen(false);
    await executeSubscription();
    setPaymentStage('ready');
  };

  const getSignaturePoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const startSignature = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current;
    const point = getSignaturePoint(event);
    if (!canvas || !point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const context = canvas.getContext('2d');
    if (!context) return;
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#111827';
    setIsSigning(true);
  };

  const drawSignature = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isSigning) return;
    const canvas = signatureCanvasRef.current;
    const point = getSignaturePoint(event);
    if (!canvas || !point) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.lineTo(point.x, point.y);
    context.stroke();
    setHasAgreementSignature(true);
  };

  const endSignature = (event: React.PointerEvent<HTMLCanvasElement>) => {
    setIsSigning(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const clearSignature = () => {
    const canvas = signatureCanvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    setHasAgreementSignature(false);
    setSignedAt('');
    toast.success('已清除手写签名');
  };

  const completeAgreementSignature = () => {
    setSignedAt(new Date().toLocaleString('zh-CN', { hour12: false }));
    setStep(selectStepNumber);
    toast.success('认购协议已签署', {
      description: '现在可以继续选择链路、连接钱包并发起认购。',
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-blue-600" />
          <p className="mt-3 text-sm text-gray-500">正在确认投资者身份...</p>
        </div>
      </div>
    );
  }

  if (!hasQualifiedAccess) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900">认购资格确认</h1>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="text-sm text-gray-500">{asset.name}</p>
          </div>
        </div>

        <Card className="border-amber-200 bg-amber-50/70 shadow-sm">
          <CardContent className="space-y-4 p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100">
              <Trophy className="h-6 w-6 text-amber-700" />
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <h2 className="text-lg font-bold text-amber-950">认购前需要先完成合格投资者认证</h2>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-amber-800">{accessReason}</p>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={() => setShowQualificationPrompt(true)}>
              查看升级提示
            </Button>
          </CardContent>
        </Card>

        <Dialog open={showQualificationPrompt} onOpenChange={setShowQualificationPrompt}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-amber-950">
                <Trophy className="h-5 w-5 text-amber-700" />
                需要合格投资者身份后才能认购
              </DialogTitle>
              <DialogDescription>{asset.name}</DialogDescription>
            </DialogHeader>
            <div className="space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-100">
                <Trophy className="h-5 w-5 text-amber-700" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-amber-950">需要合格投资者身份后才能认购</h2>
                <p className="mt-1 text-sm leading-relaxed text-amber-800">{accessReason}</p>
              </div>
            </div>

            <div className="grid gap-3 rounded-lg bg-white p-4 text-sm md:grid-cols-3">
              <div>
                <p className="text-xs text-gray-500">当前身份</p>
                <p className="mt-1 font-semibold text-gray-900">{currentIdentityLabel}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">当前认证</p>
                <p className="mt-1 font-semibold text-gray-900">{currentStatusLabel}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">认购要求</p>
                <p className="mt-1 font-semibold text-gray-900">合格投资者已认证</p>
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-100/60 p-3 text-xs leading-relaxed text-amber-800">
              准入流程：登录/注册普通投资者账户 → 选择升级为合格个人投资者或合格机构投资者 → 完成 KYC/KYB → 上传资产或收入证明 → 完成投资等级测评与 RWA 测评 → 签署风险认知书 → 审核通过后返回当前认购流程。
            </div>

            <div className="grid gap-2 rounded-lg border bg-white p-4 text-left text-sm md:grid-cols-2">
              {qualificationUnlocks.map((item) => (
                <div key={item} className="flex items-start gap-2 text-gray-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              {!isAuthenticated && !demoInvestorType && !isDemoQualified ? (
                <Button className="flex-1 bg-blue-600 hover:bg-blue-700" asChild>
                  <Link href={`/auth/investor/login?redirect=/investor/subscribe/${assetId}`}>
                    <LogIn className="mr-2 h-4 w-4" />
                    登录投资者账户
                  </Link>
                </Button>
              ) : (
                <Button className="flex-1 bg-blue-600 hover:bg-blue-700" asChild>
                  <Link href={`/auth/investor/upgrade?redirect=/investor/subscribe/${assetId}`}>
                    <Trophy className="mr-2 h-4 w-4" />
                    去升级合格投资者
                  </Link>
                </Button>
              )}
              <Button variant="outline" className="flex-1" asChild>
                <Link href={`/investor/assets/${assetId}`}>返回产品详情</Link>
              </Button>
            </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900">认购 {asset.name}</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="text-sm text-gray-500">{asset.ticker}</p>
        </div>
      </div>

      <CrossPortalAssetStatusBar
        assetName={asset.name}
        assetCode={asset.ticker}
        statusLabel="投资者申购准入"
        currentOwner="投资者"
        sourcePortal="投资者门户"
        nextAction={eligibilityChecks.every((item) => item.passed) ? '确认支付并生成协议归档' : '补齐准入检查项'}
        links={[
          { label: '产品详情', href: `/investor/assets/${assetId}` },
          { label: '升级认证', href: `/auth/investor/upgrade?redirect=/investor/subscribe/${assetId}` },
          { label: '协议中心', href: '/investor/settings' },
        ]}
      />

      <Card className="border-blue-100 bg-blue-50/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            申购准入检查
            <PhaseGoalBadge>真实流程</PhaseGoalBadge>
          </CardTitle>
          <CardDescription>系统会按身份、金额、协议、钱包四类条件阻断不合规认购。</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {eligibilityChecks.map((item) => (
            <div key={item.label} className="rounded-lg border bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-900">{item.label}</p>
                <Badge className={item.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}>
                  {item.passed ? '已满足' : '待处理'}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-gray-500">{item.detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Step Indicator */}
      <div className="flex items-center gap-2">
        {subscribeSteps.map((label, i) => (
          <div key={i} className="flex items-center gap-2 flex-1">
            <div className={cn(
              'h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
              step > i + 1 ? 'bg-emerald-500 text-white' :
              step === i + 1 ? 'bg-blue-600 text-white' :
              'bg-gray-200 text-gray-500'
            )}>
              {step > i + 1 ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
            </div>
            <span className={cn('text-xs', step >= i + 1 ? 'text-gray-900 font-medium' : 'text-gray-400')}>
              {label}
            </span>
            {i < subscribeSteps.length - 1 && <div className={cn('flex-1 h-0.5', step > i + 1 ? 'bg-emerald-500' : 'bg-gray-200')} />}
          </div>
        ))}
      </div>

      {/* Step 1: Subscription agreement signature */}
      {step === 1 && (
        <Card className="border-0 shadow-lg">
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                <PenLine className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-900">认购协议书签署</h2>
                  <PhaseGoalBadge>一期</PhaseGoalBadge>
                </div>
                <p className="text-sm text-gray-500">请先阅读并手写签署，签署完成后才能进入认购流程</p>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto rounded-lg border bg-slate-50 p-4 text-sm leading-relaxed text-gray-600 space-y-3">
              <p className="font-semibold text-gray-900">Starrysea RWA 数字资产认购协议书</p>
              <p>投资者确认已充分阅读 {asset.name} 的产品说明、风险披露、锁仓安排、分红及赎回规则，并理解 RWA 代币化产品可能存在底层资产估值波动、链上结算、智能合约、流动性和监管变化风险。</p>
              <p>投资者确认本次认购资金来源合法，已完成平台要求的 KYC/KYB、资产认证和风险测评，并同意 Starrysea、持牌券商及管理后台留存本协议及认购份额协议书用于审计和合规核查。</p>
              <p>投资者确认认购成功后，平台将基于链上支付结果生成认购份额协议书，载明认购金额、份额数量、钱包地址、交易哈希和签署时间。</p>
            </div>

            <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                checked={agreementAccepted}
                onChange={(event) => setAgreementAccepted(event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-gray-300"
              />
              <span className="text-gray-600">本人/本机构已阅读并同意《RWA 数字资产认购协议书》和《风险披露声明》。</span>
            </label>

            <div className="rounded-lg border bg-white p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-gray-900">手写签名</p>
                  <p className="text-xs text-gray-500">请由投资者本人或机构授权签署人在下方签署</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={clearSignature} disabled={!hasAgreementSignature}>
                  清除
                </Button>
              </div>
              <div className="relative overflow-hidden rounded-lg border border-dashed border-gray-300 bg-slate-50">
                <canvas
                  ref={signatureCanvasRef}
                  width={900}
                  height={220}
                  className="h-36 w-full touch-none cursor-crosshair"
                  onPointerDown={startSignature}
                  onPointerMove={drawSignature}
                  onPointerUp={endSignature}
                  onPointerCancel={endSignature}
                  aria-label="认购协议手写签名栏"
                />
                {!hasAgreementSignature && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-400">
                    在此处手写签名
                  </div>
                )}
                <div className="pointer-events-none absolute bottom-5 left-6 right-6 border-b border-gray-300" />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                <span>协议编号：PRE-{asset.ticker}-DRAFT</span>
                <span>{hasAgreementSignature ? '已完成签名' : '待签名'}</span>
              </div>
            </div>

            <Button
              className="w-full bg-blue-600 hover:bg-blue-700 h-11"
              onClick={completeAgreementSignature}
              disabled={!agreementAccepted || !hasAgreementSignature}
            >
              已阅读并签署，进入认购流程
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Select chain & amount */}
      {step === selectStepNumber && (
        <Card className="border-0 shadow-lg">
          <CardContent className="p-6 space-y-6">
            {/* Wallet Connection Status */}
            <div className={cn(
              'rounded-xl p-4 border-2',
              isWalletConnected ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'
            )}>
              {isWalletConnected && wallet ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                      <Wallet className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-emerald-900">钱包已连接</p>
                      <p className="text-xs font-mono text-emerald-700">{wallet.address}</p>
                    </div>
                  </div>
                  <Badge className="bg-emerald-100 text-emerald-700">{wallet.chain}</Badge>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 bg-amber-100 rounded-lg flex items-center justify-center">
                      <Wallet className="h-4 w-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-amber-900">请先连接钱包</p>
                      <p className="text-xs text-amber-700">连接钱包后，您的钱包地址将自动加入该产品的白名单</p>
                    </div>
                  </div>
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700 gap-1.5" onClick={() => setShowWalletPicker(true)}>
                    <Link2 className="h-4 w-4" />
                    连接钱包
                  </Button>
                </div>
              )}
            </div>

            {/* Chain Selection */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-3 block">选择部署链</Label>
              <div className="grid grid-cols-2 gap-3">
                {asset.chains.map(chain => (
                  <button
                    key={chain.id}
                    onClick={() => setSelectedChain(chain.id)}
                    className={cn(
                      'p-3 rounded-xl border-2 text-left transition-all',
                      selectedChain === chain.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    )}
                  >
                    <p className="font-medium text-gray-900">{chain.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">支付: {asset.supportedCurrencies.join('、')}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-sm font-medium text-gray-700 mb-3 block">选择支付币种</Label>
              <div className="grid grid-cols-2 gap-3">
                {asset.supportedCurrencies.map((currency) => (
                  <button
                    key={currency}
                    type="button"
                    onClick={() => setSelectedCurrency(currency)}
                    className={cn(
                      'rounded-xl border-2 px-4 py-3 text-left transition-all',
                      selectedSupportedCurrency === currency ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300',
                    )}
                  >
                    <p className="font-medium text-gray-900">{currency}</p>
                    <p className="text-xs text-gray-500 mt-0.5">该产品支持申购币种</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Amount Input */}
            <div>
              <Label className="text-sm font-medium text-gray-700 mb-2 block">认购金额</Label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">$</span>
                <Input
                  type="number"
                  placeholder={`最低 ${asset.minInvestment.toLocaleString()}`}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="pl-8 text-lg font-semibold h-12"
                />
              </div>
              <div className="flex gap-2 mt-2">
                {[1000, 5000, 10000, 50000].map(v => (
                  <Button key={v} variant="outline" size="sm" className="text-xs" onClick={() => setAmount(String(v))}>
                    ${v.toLocaleString()}
                  </Button>
                ))}
              </div>
            </div>

            {/* Estimated Info */}
            {investAmount > 0 && (
              <div className="bg-blue-50 rounded-xl p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">预估获得份额</span>
                  <span className="font-bold text-blue-700">{estimatedShares.toFixed(4)} {asset.ticker}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">年化收益预估</span>
                  <span className="font-bold text-emerald-600">${estimatedReturn.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">支付币种</span>
                  <span className="font-medium text-gray-900">{selectedSupportedCurrency}</span>
                </div>
              </div>
            )}

            {/* Info Note */}
            <div className="flex items-start gap-2 text-xs text-gray-500 bg-gray-50 rounded-lg p-3">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <p>连接钱包并认购后，您的钱包地址将自动加入该RWA产品的白名单列表。代币将铸造至您的钱包地址，由发行管理合约统一管理。</p>
            </div>

            <Button
              className="w-full bg-blue-600 hover:bg-blue-700 h-11"
              onClick={() => setStep(needsMultiSig ? authStepNumber : payStepNumber)}
              disabled={!isWalletConnected || investAmount < asset.minInvestment}
            >
              下一步：{needsMultiSig ? '大额授权' : '确认并支付'}
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
            {(!isWalletConnected || investAmount < asset.minInvestment) && (
              <p className="text-center text-xs text-gray-500">
                请先连接钱包，并确认认购金额不低于 ${asset.minInvestment.toLocaleString()}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3: Multi-sig Authorization (for large subscriptions >= $10,000) */}
      {step === authStepNumber && needsMultiSig && !subscribeResult && (
        <Card className="border-0 shadow-lg">
          <CardContent className="p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-amber-600" />
              <h2 className="text-lg font-bold text-gray-900">大额认购授权</h2>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="text-sm text-gray-500">认购金额达到或超过 $10,000，需要多方授权确认后方可执行支付</p>

            {/* Amount Warning */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-amber-800">大额交易提醒</p>
                <p className="text-amber-700">本次认购金额 <strong>${investAmount.toLocaleString()}</strong>，需经以下审批人授权</p>
              </div>
            </div>

            {/* Approvers List */}
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-gray-700">审批人列表</h3>
              {[
                { name: '合规审核员', status: 'approved', time: '刚刚' },
                { name: '风控经理', status: 'approved', time: '1分钟前' },
                { name: '投资总监', status: multiSigApproved ? 'approved' : 'pending', time: multiSigApproved ? '刚刚' : '' },
              ].map((approver, i) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-white rounded-lg border">
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                    approver.status === 'approved' ? 'bg-emerald-500' : 'bg-gray-300'
                  }`}>
                    {approver.status === 'approved' ? <CheckCircle2 className="h-4 w-4" /> : (i + 1)}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{approver.name}</p>
                    <p className="text-xs text-gray-400">{approver.status === 'approved' ? `已通过 · ${approver.time}` : '等待审批'}</p>
                  </div>
                  <Badge className={approver.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}>
                    {approver.status === 'approved' ? '已授权' : '待授权'}
                  </Badge>
                </div>
              ))}
            </div>

            {/* Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-gray-500">
                <span>审批进度</span>
                <span>{multiSigApproved ? '3/3 已授权' : '2/3 已授权'}</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: multiSigApproved ? '100%' : '66%' }} />
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(selectStepNumber)} className="flex-1">
                返回
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700"
                onClick={handleMultiSigApprove}
                disabled={loading || multiSigApproved}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    等待授权...
                  </>
                ) : (
                  <>
                    <Shield className="h-4 w-4 mr-2" />
                    {multiSigApproved ? '已完成授权' : '模拟最终授权'}
                  </>
                )}
              </Button>
            </div>

            <p className="text-[10px] text-center text-gray-400">演示模式：点击按钮模拟投资总监完成最终授权</p>
          </CardContent>
        </Card>
      )}

      {/* Step 2 (small) / Step 3 (large): Confirm & Pay */}
      {step === payStepNumber && (
        <Card className="border-0 shadow-lg">
          <CardContent className="p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-gray-900">确认并支付</h2>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="text-sm text-gray-500">核对认购信息后发起链上支付，支付完成后自动加入白名单并铸造代币</p>

            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-800">
              认购协议已于 {signedAt || '当前会话'} 完成签署，认购成功后将自动生成认购份额协议书。
            </div>

            {needsMultiSig && !multiSigApproved && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm text-amber-800">
                本次认购金额属于大额交易，请先完成「大额授权」后再进行支付。
              </div>
            )}

            {/* Subscription Summary */}
            <div className="space-y-3 rounded-xl border bg-white p-4">
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-600">产品名称</span>
                <span className="font-medium">{asset.name}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-600">认购金额</span>
                <span className="font-bold text-lg">${investAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-600">部署链</span>
                <Badge>{selectedChainInfo?.name || 'Ethereum'}</Badge>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-600">支付币种</span>
                <span>{selectedSupportedCurrency}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-600">预估份额</span>
                <span className="font-bold text-blue-600">{estimatedShares.toFixed(4)} {asset.ticker}</span>
              </div>
              {isWalletConnected && wallet && (
                <div className="flex justify-between pt-2 border-t border-gray-100">
                  <span className="text-gray-600">白名单钱包</span>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-emerald-100 text-emerald-700">自动加入</Badge>
                    <code className="text-xs font-mono">{wallet.address.slice(0, 6)}...{wallet.address.slice(-4)}</code>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Flow Visualization */}
            <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl p-5 space-y-4">
              {/* From: Investor Wallet */}
              <div className="flex items-center gap-3 bg-white rounded-lg p-3 border">
                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <Wallet className="h-5 w-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">投资者钱包（支付方）</p>
                  <p className="text-xs font-mono text-gray-500 truncate">{wallet?.address || '0x742d...4a2b'}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-red-600">-{investAmount.toLocaleString()}</p>
                  <p className="text-xs text-gray-500">{selectedSupportedCurrency}</p>
                </div>
              </div>

              {/* Arrow */}
              <div className="flex items-center justify-center py-1">
                <div className="flex flex-col items-center">
                  <div className="h-6 w-6 rounded-full bg-blue-600 text-white flex items-center justify-center">
                    <ChevronRight className="h-4 w-4 rotate-90" />
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <div className="h-0.5 w-8 bg-blue-300" />
                    <span className="text-[10px] text-blue-600 font-medium whitespace-nowrap">链上转账</span>
                    <div className="h-0.5 w-8 bg-blue-300" />
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5">{selectedChainInfo?.name || 'Ethereum'} Network</p>
                </div>
              </div>

              {/* To: Issuance Management Contract */}
              <div className="flex items-center gap-3 bg-white rounded-lg p-3 border">
                <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                  <Shield className="h-5 w-5 text-emerald-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">发行管理合约（接收方）</p>
                  <p className="text-xs font-mono text-gray-500 truncate">0x1a2b...9c8d</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-emerald-600">+{investAmount.toLocaleString()}</p>
                  <p className="text-xs text-gray-500">{selectedSupportedCurrency}</p>
                </div>
              </div>
            </div>

            {/* Payment Details */}
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500">支付币种</span>
                <div className="flex items-center gap-2">
                  <Badge className="bg-blue-100 text-blue-700">{selectedSupportedCurrency}</Badge>
                  <span className="text-xs text-gray-400">ERC-20</span>
                </div>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500">支付金额</span>
                <span className="font-bold">${investAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500">网络手续费（Gas）</span>
                <span className="text-gray-700">~$2.50</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-gray-100">
                <span className="text-gray-500">预计确认时间</span>
                <span className="text-gray-700">~30 秒</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-gray-500">合约操作</span>
                <div className="flex items-center gap-1">
                  <Badge variant="outline" className="text-[10px]">自动白名单</Badge>
                  <Badge variant="outline" className="text-[10px]">代币铸造</Badge>
                </div>
              </div>
            </div>

            {/* Info */}
            <div className="flex items-start gap-2 text-xs text-gray-500 bg-amber-50 rounded-lg p-3 border border-amber-200">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
              <p>稳定币将转入发行管理合约，合约自动执行：1) 将您的钱包地址加入白名单；2) 铸造对应数量的 RWA 代币至您的钱包；3) 锁仓规则按产品条款执行。</p>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-600">
                我已阅读并同意《RWA数字资产认购协议》和《风险披露声明》，了解投资风险，确认认购后钱包地址将自动加入产品白名单
              </span>
            </label>

            {/* Payment Channel */}
            <div className="rounded-lg border bg-white p-4">
              <p className="text-sm font-medium text-gray-900 mb-2">支付方式</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentChannel('extension')}
                  className={cn(
                    'rounded-lg border p-3 text-left transition-all',
                    paymentChannel === 'extension' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                  )}
                >
                  <p className="text-sm font-medium text-gray-900">插件钱包</p>
                  <p className="text-xs text-gray-500 mt-0.5">浏览器弹窗确认与签名</p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentChannel('mobile')}
                  className={cn(
                    'rounded-lg border p-3 text-left transition-all',
                    paymentChannel === 'mobile' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                  )}
                >
                  <p className="text-sm font-medium text-gray-900">手机App钱包</p>
                  <p className="text-xs text-gray-500 mt-0.5">WalletConnect 跳转签名</p>
                </button>
              </div>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" onClick={() => setStep(selectStepNumber)} className="flex-1">
                返回修改
              </Button>
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700"
                onClick={handleSubmit}
                disabled={loading || !agree || (needsMultiSig && !multiSigApproved)}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    处理中...
                  </>
                ) : (
                  <>
                    <Coins className="h-4 w-4 mr-2" />
                    确认并支付
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Success */}
      {step === successStepNumber && subscribeResult && (
        <Card className="border-0 shadow-lg">
          <CardContent className="p-8 text-center space-y-4">
            <div className="h-16 w-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">认购成功</h2>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="text-gray-500">您的钱包已自动加入白名单，代币已铸造至您的钱包</p>

            <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl p-5 space-y-4 text-left">
              <div className="flex justify-between">
                <span className="text-gray-600">投资金额</span>
                <span className="font-bold">${investAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">获得代币</span>
                <span className="text-xl font-bold text-emerald-600">{subscribeResult.tokenShares.toFixed(4)} {asset.ticker}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">交易哈希</span>
                <div className="flex items-center gap-1">
                  <code className="text-xs font-mono bg-white px-2 py-1 rounded border">
                    {subscribeResult.txHash.slice(0, 10)}...{subscribeResult.txHash.slice(-8)}
                  </code>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(subscribeResult.txHash)}>
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              {isWalletConnected && wallet && (
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">接收钱包</span>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-emerald-100 text-emerald-700">{wallet.chain}</Badge>
                    <code className="text-xs font-mono">{wallet.address.slice(0, 6)}...{wallet.address.slice(-4)}</code>
                  </div>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-gray-600">白名单状态</span>
                <Badge className="bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  已自动加入
                </Badge>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <Button variant="outline" className="w-full" onClick={() => router.push('/investor/subscriptions')}>
                <FileText className="h-4 w-4 mr-2" />
                查看认购记录与份额协议书
              </Button>
              <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
                <Link href="/investor/subscriptions">
                  <FileText className="h-4 w-4 mr-2" />
                  查看我的认购记录
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link href="/investor/portfolio">
                  查看我的持仓
                </Link>
              </Button>
              <Button asChild variant="ghost" className="w-full">
                <Link href={`/investor/assets/${assetId}`}>
                  返回产品详情
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment Simulation Modal */}
      <Dialog open={paymentOpen} onOpenChange={(open) => {
        if (!loading) setPaymentOpen(open);
      }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-blue-600" />
              {paymentTitle}
            </DialogTitle>
            <DialogDescription>
              {paymentChannel === 'extension'
                ? '模拟浏览器插件钱包弹窗确认与签名流程'
                : '模拟手机钱包 App（WalletConnect）确认与签名流程'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-lg border bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">支付金额</span>
                <span className="font-semibold">${investAmount.toLocaleString()}</span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-gray-600">网络</span>
                <span className="font-medium">{selectedChainInfo?.name || 'Ethereum'}</span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-gray-600">支付币种</span>
                <span className="font-medium">{selectedSupportedCurrency}</span>
              </div>
            </div>

            <div className="grid gap-2 rounded-lg border p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">当前状态</span>
                <span className="font-medium">
                  {paymentStage === 'ready' && '待确认'}
                  {paymentStage === 'wallet' && '已打开钱包确认'}
                  {paymentStage === 'signing' && '签名中'}
                  {paymentStage === 'submitted' && '已提交链上'}
                </span>
              </div>
              {paymentChannel === 'extension' ? (
                <div className="text-xs text-gray-500 leading-relaxed">
                  1) 浏览器弹出插件钱包 → 2) 查看交易详情 → 3) 确认支付 → 4) 签名并发送
                </div>
              ) : (
                <div className="text-xs text-gray-500 leading-relaxed">
                  1) 触发 WalletConnect → 2) 手机钱包 App 跳转 → 3) 生物识别/密码确认 → 4) 签名并广播
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setPaymentOpen(false)} disabled={loading}>
                取消
              </Button>
              <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={runPaymentSimulation} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    处理中...
                  </>
                ) : (
                  paymentChannel === 'extension' ? '模拟插件钱包确认' : '模拟手机钱包确认'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Wallet Picker Modal */}
      {showWalletPicker && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md border-0 shadow-2xl">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Link2 className="h-5 w-5 text-blue-600" />
                  连接钱包
                </CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setShowWalletPicker(false)}>
                  ✕
                </Button>
              </div>
              <CardDescription>选择钱包连接后，您的钱包地址将自动加入产品白名单</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {walletOptions.map(wo => (
                <button
                  key={wo.id}
                  className="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-gray-200 hover:border-blue-400 hover:bg-blue-50 transition-all"
                  onClick={() => {
                    connectWallet();
                    setShowWalletPicker(false);
                    toast.success('钱包已连接', {
                      description: '该钱包地址将用于当前认购与白名单同步。',
                    });
                  }}
                >
                  <span className="text-2xl">{wo.icon}</span>
                  <span className="font-medium text-gray-900">{wo.name}</span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
