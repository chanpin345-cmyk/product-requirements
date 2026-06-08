'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  TrendingUp,
  Landmark,
  Clock,
  DollarSign,
  Globe,
  FileText,
  Building2,
  PieChart,
  Bitcoin,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getProductsForInvestor } from '@/lib/product-utils';
import { useAssetAttributeConfig } from '@/lib/asset-attribute-config';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';


// 产品类型定义
type AssetType = 
  | 'money_market_fund'      // 货币市场基金
  | 'fixed_income_fund'       // 固定收益/债券基金
  | 'equity_fund'            // 股票基金及ETF
  | 'equity_token'           // 公司股权
  | 'finance_lease'          // 融资租赁资产
  | 'private_credit'         // 私募信贷
  | 'real_estate_fund'
  | 'private_equity'
  | 'private_company_equity'
  | 'private_fund_equity'
  | 'yield_certificate'
  | 'receivable_yield_right';

interface Asset {
  id: string;
  name: string;
  code: string;
  ticker: string;
  type: string;
  status: string;
  annualReturn: number;
  currentNav: number;
  totalValueLocked: number;
  riskLevel: 'low' | 'medium' | 'high';
  underlyingAsset: string;
  underlyingAssetJurisdiction?: string;
  chains: string[];
  allowedInvestors?: string[];
  maturity: string;
  minSubscription: number;
  currency: string;
  issuerName: string;       // 发行方名称
  issuerLogo?: string;      // 发行方Logo
}

// 产品类型配置
const ASSET_TYPE_CONFIG: Record<AssetType, { label: string; labelEn: string; icon: LucideIcon; color: string }> = {
  money_market_fund: { 
    label: '货币市场基金', 
    labelEn: 'Money Market Fund', 
    icon: DollarSign, 
    color: 'bg-blue-100 text-blue-700' 
  },
  fixed_income_fund: { 
    label: '固定收益/债券基金', 
    labelEn: 'Fixed Income/Bond Fund', 
    icon: PieChart, 
    color: 'bg-green-100 text-green-700' 
  },
  equity_fund: { 
    label: '股票基金及ETF', 
    labelEn: 'Equity Fund & ETF', 
    icon: TrendingUp, 
    color: 'bg-purple-100 text-purple-700' 
  },
  equity_token: { 
    label: '公司股权', 
    labelEn: 'Corporate Equity', 
    icon: Building2, 
    color: 'bg-amber-100 text-amber-700' 
  },
  finance_lease: { 
    label: '融资租赁资产', 
    labelEn: 'Finance Lease', 
    icon: FileText, 
    color: 'bg-teal-100 text-teal-700' 
  },
  private_equity: { 
    label: '其他非标准化资产', 
    labelEn: 'Private/Alternative Assets', 
    icon: Bitcoin, 
    color: 'bg-rose-100 text-rose-700' 
  },
  private_credit: {
    label: '私募信贷',
    labelEn: 'Private Credit',
    icon: Wallet,
    color: 'bg-indigo-100 text-indigo-700'
  },
  real_estate_fund: {
    label: '不动产基金',
    labelEn: 'Real Estate Fund',
    icon: Building2,
    color: 'bg-emerald-100 text-emerald-700'
  },
  private_company_equity: {
    label: '非上市公司股权',
    labelEn: 'Private Company Equity',
    icon: Building2,
    color: 'bg-amber-100 text-amber-700'
  },
  private_fund_equity: {
    label: '私募基金股权',
    labelEn: 'Private Fund Equity',
    icon: Landmark,
    color: 'bg-violet-100 text-violet-700'
  },
  yield_certificate: {
    label: '收益凭证类',
    labelEn: 'Yield Certificate',
    icon: Wallet,
    color: 'bg-cyan-100 text-cyan-700'
  },
  receivable_yield_right: {
    label: '应收账款收益权',
    labelEn: 'Receivable Yield Right',
    icon: FileText,
    color: 'bg-sky-100 text-sky-700'
  },
};

// 获取已审核通过的产品
const getMockAssets = (): Asset[] => {
  return getProductsForInvestor() as Asset[];
};

const mockAssets: Asset[] = getMockAssets();

const ChainIcon = ({ chain, size = 'h-4 w-4' }: { chain: string; size?: string }) => {
  if (chain === 'ethereum') {
    return (
      <svg className={size} viewBox="0 0 256 417" fill="none">
        <path fill="#8c8c8c" d="M127.961 0l-2.795 9.5v275.668l2.795 2.79 127.962-75.638z"/>
        <path fill="#d1d1d1" d="M127.962 0L0 212.32l127.962 75.639V154.158z"/>
      </svg>
    );
  }
  if (chain === 'polygon') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#8247E5"/>
        <path d="M169.5 106.5l-36-20.8a6.5 6.5 0 00-6 0l-36 20.8a6.5 6.5 0 00-3.25 5.6v41.6a6.5 6.5 0 003.25 5.6l36 20.8a6.5 6.5 0 006 0l36-20.8a6.5 6.5 0 003.25-5.6v-41.6a6.5 6.5 0 00-3.25-5.6z" fill="#fff"/>
      </svg>
    );
  }
  if (chain === 'arbitrum') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#28A0F0"/>
        <path fill="#fff" d="M128 80l-48 48 48 48 48-48-48-48zm48 36l-36 36-36-36 36-36 36 36z"/>
      </svg>
    );
  }
  if (chain === 'optimism') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#FF0420"/>
        <circle cx="128" cy="128" r="40" fill="#fff"/>
      </svg>
    );
  }
  if (chain === 'base') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#0052FF"/>
        <path fill="#fff" d="M168 108c-8 0-15 7-15 15s7 15 15 15c0 16-15 28-32 28h-16v-26h16c8 0 15-7 15-15s-7-17-15-17h-32v-16h48c16 0 30 12 30 28 0 8-4 16-14 16zm-80-16h16v58h-16v-58zm48 32h16v26h-16v-26z"/>
      </svg>
    );
  }
  return <Globe className={size} />;
};

const formatCurrency = (value: number, currency: string = 'USD') => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

const formatNumber = (value: number) => {
  if (value >= 1e9) {
    return (value / 1e9).toFixed(1) + 'B';
  }
  if (value >= 1e6) {
    return (value / 1e6).toFixed(1) + 'M';
  }
  if (value >= 1e3) {
    return (value / 1e3).toFixed(1) + 'K';
  }
  return value.toFixed(0);
};

export default function AssetsPage() {
  const { config: assetAttributeConfig } = useAssetAttributeConfig();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedRisk, setSelectedRisk] = useState<string>('all');
  const [selectedChain, setSelectedChain] = useState<string>('all');

  const assetTypeOptions = useMemo(() => {
    const configuredTypes = assetAttributeConfig.assetTypes
      .filter((item) => item.enabled)
      .map((item) => {
        const baseConfig = Object.prototype.hasOwnProperty.call(ASSET_TYPE_CONFIG, item.id)
          ? ASSET_TYPE_CONFIG[item.id as AssetType]
          : null;
        return {
          key: item.id,
          label: item.label,
          labelEn: item.labelEn,
          icon: baseConfig?.icon || Wallet,
          color: item.color || baseConfig?.color || 'bg-slate-100 text-slate-700',
        };
      });

    const missingProductTypes = Array.from(new Set(mockAssets.map((asset) => asset.type)))
      .filter((type) => !configuredTypes.some((item) => item.key === type))
      .map((type) => {
        const baseConfig = Object.prototype.hasOwnProperty.call(ASSET_TYPE_CONFIG, type)
          ? ASSET_TYPE_CONFIG[type as AssetType]
          : null;
        return {
          key: type,
          label: baseConfig?.label || type,
          labelEn: baseConfig?.labelEn || type,
          icon: baseConfig?.icon || Wallet,
          color: baseConfig?.color || 'bg-slate-100 text-slate-700',
        };
      });

    return [...configuredTypes, ...missingProductTypes];
  }, [assetAttributeConfig.assetTypes]);

  // 公链配置
  const chainConfig = {
    all: { label: '全部链', color: 'bg-gray-100 text-gray-700', borderColor: 'border-gray-200' },
    ethereum: { label: 'Ethereum', color: 'bg-slate-100 text-slate-700', borderColor: 'border-slate-300' },
    polygon: { label: 'Polygon', color: 'bg-purple-100 text-purple-700', borderColor: 'border-purple-300' },
    arbitrum: { label: 'Arbitrum', color: 'bg-blue-100 text-blue-700', borderColor: 'border-blue-300' },
    optimism: { label: 'Optimism', color: 'bg-red-100 text-red-700', borderColor: 'border-red-300' },
    base: { label: 'Base', color: 'bg-blue-100 text-blue-700', borderColor: 'border-blue-400' },
  };

  // 统计各链产品数量
  const chainStats = Object.keys(chainConfig).reduce((acc, chain) => {
    if (chain === 'all') {
      acc[chain] = mockAssets.length;
    } else {
      acc[chain] = mockAssets.filter(a => a.chains.includes(chain)).length;
    }
    return acc;
  }, {} as Record<string, number>);

  const filteredAssets = mockAssets.filter((asset) => {
    const matchesSearch = asset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      asset.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      asset.ticker.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesType = selectedType === 'all' || asset.type === selectedType;
    const matchesRisk = selectedRisk === 'all' || asset.riskLevel === selectedRisk;
    const matchesChain = selectedChain === 'all' || asset.chains.includes(selectedChain);
    
    return matchesSearch && matchesType && matchesRisk && matchesChain;
  });

  const getRiskBadge = (level: string) => {
    switch (level) {
      case 'low':
        return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">低风险</Badge>;
      case 'medium':
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">中风险</Badge>;
      case 'high':
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">高风险</Badge>;
      default:
        return <Badge variant="secondary">{level}</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold text-gray-900">产品列表</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="text-gray-500">浏览并选择适合您的数字化资产投资产品</p>
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <div className="flex flex-wrap items-center gap-2">
              <span>平台当前执行合格投资者准入规则：普通投资者可浏览产品，发起认购前需完成基础 KYC、资产认证并升级为合格投资者。</span>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="搜索产品名称、代码或代币..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <Select value={selectedType} onValueChange={setSelectedType}>
            <SelectTrigger className="w-full md:w-[200px]">
              <SelectValue placeholder="产品类型" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部类型</SelectItem>
              {assetTypeOptions.map((config) => (
                <SelectItem key={config.key} value={config.key}>
                  <div className="flex items-center gap-2">
                    <config.icon className="h-4 w-4" />
                    <span>{config.label}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedRisk} onValueChange={setSelectedRisk}>
            <SelectTrigger className="w-full md:w-[150px]">
              <SelectValue placeholder="风险等级" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部等级</SelectItem>
              <SelectItem value="low">低风险</SelectItem>
              <SelectItem value="medium">中风险</SelectItem>
              <SelectItem value="high">高风险</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedChain} onValueChange={setSelectedChain}>
            <SelectTrigger className="w-full md:w-[150px]">
              <SelectValue placeholder="公链" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部链</SelectItem>
              <SelectItem value="ethereum">
                <div className="flex items-center gap-2">
                  <ChainIcon chain="ethereum" />
                  <span>Ethereum</span>
                </div>
              </SelectItem>
              <SelectItem value="polygon">
                <div className="flex items-center gap-2">
                  <ChainIcon chain="polygon" />
                  <span>Polygon</span>
                </div>
              </SelectItem>
              <SelectItem value="arbitrum">
                <div className="flex items-center gap-2">
                  <ChainIcon chain="arbitrum" />
                  <span>Arbitrum</span>
                </div>
              </SelectItem>
              <SelectItem value="optimism">
                <div className="flex items-center gap-2">
                  <ChainIcon chain="optimism" />
                  <span>Optimism</span>
                </div>
              </SelectItem>
              <SelectItem value="base">
                <div className="flex items-center gap-2">
                  <ChainIcon chain="base" />
                  <span>Base</span>
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Chain Filter Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {Object.entries(chainConfig).map(([key, config]) => {
            const isSelected = selectedChain === key;
            const count = chainStats[key];
            
            return (
              <button
                key={key}
                onClick={() => setSelectedChain(key)}
                className={`px-4 py-2 rounded-lg border-2 transition-all flex items-center gap-2 ${
                  isSelected 
                    ? `${config.color} border-current font-medium` 
                    : 'bg-white border-gray-200 hover:border-gray-300'
                }`}
              >
                {key !== 'all' && <ChainIcon chain={key} />}
                <span>{config.label}</span>
                <Badge 
                  variant={isSelected ? "default" : "secondary"}
                  className={`ml-1 ${isSelected ? 'bg-white/50' : ''}`}
                >
                  {count}
                </Badge>
              </button>
            );
          })}
        </div>

        {/* Asset Type Cards */}
        <div className="mb-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {assetTypeOptions.map((config) => {
            const key = config.key;
            const Icon = config.icon;
            const count = mockAssets.filter(a => a.type === key).length;
            const isSelected = selectedType === key;
            
            return (
              <button
                key={key}
                onClick={() => setSelectedType(isSelected ? 'all' : key)}
                className={`p-4 rounded-xl border-2 transition-all text-left ${
                  isSelected 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className={`h-10 w-10 rounded-lg ${config.color} flex items-center justify-center mb-2`}>
                  <Icon className="h-5 w-5" />
                </div>
                <p className="font-medium text-sm text-gray-900">{config.label}</p>
                <p className="text-xs text-gray-500 mt-1">{count} 个产品</p>
              </button>
            );
          })}
        </div>

        {/* Results Count */}
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            共找到 <span className="font-medium text-gray-900">{filteredAssets.length}</span> 个产品
          </p>
          <PhaseGoalBadge>一期</PhaseGoalBadge>
        </div>

        {/* Asset Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAssets.map((asset) => {
            const typeConfig = assetTypeOptions.find((item) => item.key === asset.type) || {
              key: asset.type,
              label: asset.type,
              labelEn: asset.type,
              icon: Wallet,
              color: 'bg-slate-100 text-slate-700',
            };
            const TypeIcon = typeConfig.icon;
            
            return (
              <Link key={asset.id} href={`/investor/assets/${asset.id}`}>
                <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer border-gray-200">
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-3">
                      <div className={`h-10 w-10 rounded-lg ${typeConfig.color} flex items-center justify-center flex-shrink-0`}>
                        <TypeIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-base truncate">{asset.name}</CardTitle>
                        <p className="text-xs text-gray-500">{asset.code}</p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {/* Issuer */}
                      <div className="flex items-center gap-2 text-sm">
                        <Building2 className="h-4 w-4 text-gray-400" />
                        <span className="text-gray-600 truncate">{asset.issuerName}</span>
                      </div>

                      {/* Annual Return & Ticker */}
                      <div className="flex items-end justify-between">
                        <div>
                          <p className="text-xs text-gray-500">参考年化收益率</p>
                          <p className="text-2xl font-bold text-emerald-600">
                            {asset.annualReturn > 0 ? '+' : ''}{asset.annualReturn.toFixed(1)}%
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-500">代币符号</p>
                          <p className="text-sm font-medium">{asset.ticker}</p>
                        </div>
                      </div>

                      {/* Tags */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs border-blue-200 text-blue-600 bg-blue-50/50">
                          {typeConfig.label}
                        </Badge>
                        {getRiskBadge(asset.riskLevel)}
                        <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">
                          认购需合格投资者
                        </Badge>
                      </div>

                      {/* Underlying Assets Preview */}
                      <div className="pt-2 border-t border-gray-100">
                        <p className="text-xs text-gray-500 mb-1">底层资产</p>
                        <p className="text-sm text-gray-700 truncate">{asset.underlyingAsset}</p>
                        {asset.underlyingAssetJurisdiction && (
                          <div className="flex items-center gap-1 mt-1">
                            <Globe className="h-3 w-3 text-blue-500" />
                            <span className="text-xs text-blue-600">{asset.underlyingAssetJurisdiction}</span>
                          </div>
                        )}
                      </div>

                      {/* Stats */}
                      <div className="pt-3 border-t border-gray-100 grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-xs text-gray-500">总锁仓量</p>
                          <p className="text-sm font-medium">${formatNumber(asset.totalValueLocked)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">最低认购</p>
                          <p className="text-sm font-medium">{formatCurrency(asset.minSubscription)}</p>
                        </div>
                      </div>

                      {/* Chain & Maturity */}
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center gap-1 text-xs text-gray-500">
                          <ChainIcon chain={asset.chains[0]} />
                          <span className="capitalize">{asset.chains[0]}</span>
                          {asset.chains.length > 1 && (
                            <Badge variant="outline" className="ml-1 text-xs">+{asset.chains.length - 1}</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-gray-500">
                          <Clock className="h-3 w-3" />
                          <span>{asset.maturity}</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        {/* Empty State */}
        {filteredAssets.length === 0 && (
          <div className="text-center py-12">
            <div className="h-16 w-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">未找到匹配的产品</h3>
            <p className="text-gray-500">请尝试调整搜索条件或筛选器</p>
          </div>
        )}
      </div>
    </div>
  );
}
