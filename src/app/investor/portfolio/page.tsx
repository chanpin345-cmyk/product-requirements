'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Download,
  RefreshCw,
  Percent,
  Lock,
  PieChart,
  ChevronRight,
  ExternalLink,
  Clock,
  CircleDollarSign,
  Layers,
  Shield,
  Plus,
  ArrowLeft,
  Link2,
  Copy,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Calendar,
  ArrowUpRight,
  Activity,
  Target,
  Zap,
  Globe,
  Hash,
  Info,
  Timer,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  formatCurrency,
  formatPercent,
  formatNumber,
} from '@/lib/mock-data';
import { useInvestorData } from '@/contexts/investor-data-context';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

const COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444'];

// ─── Mock chain & wallet data with rich dimensions ───
interface WalletHolding {
  address: string;
  shortAddress: string;
  shares: number;
  lockedShares: number;
  currentValue: number;
  costBasis: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  contractAddress: string;
  txHash: string;
  subscribedAt: string;
  chainExplorerUrl: string;
  nav: number;
  navChange24h: number;
  dividendEarned: number;
  nextUnlockDate: string;
  nextUnlockShares: number;
}

interface ChainHolding {
  chain: string;
  chainIcon: string;
  chainColor: string;
  totalShares: number;
  totalValue: number;
  totalPnL: number;
  wallets: WalletHolding[];
}

interface LockScheduleItem {
  date: string;
  shares: number;
  released: boolean;
  wallet: string;
  chain: string;
}

interface DividendRecord {
  date: string;
  amount: number;
  shares: number;
  perShare: number;
  status: string;
  txHash: string;
  chain: string;
}

interface NAVHistoryPoint {
  date: string;
  nav: number;
}

interface TradeRecord {
  id: string;
  type: 'subscribe' | 'redeem' | 'dividend';
  date: string;
  amount: number;
  shares: number;
  nav: number;
  status: 'confirmed' | 'pending' | 'failed';
  chain: string;
  wallet: string;
  txHash: string;
}

// ─── Mock data keyed by position ID (h1,h2,... matching getPositions) ───
const CHAIN_STYLES: Record<string, { icon: string; color: string; explorer: string }> = {
  Ethereum: { icon: 'Ξ', color: 'bg-blue-100 text-blue-700 border-blue-200', explorer: 'https://etherscan.io' },
  Polygon: { icon: '⬡', color: 'bg-purple-100 text-purple-700 border-purple-200', explorer: 'https://polygonscan.com' },
  Arbitrum: { icon: '◈', color: 'bg-sky-100 text-sky-700 border-sky-200', explorer: 'https://arbiscan.io' },
  Optimism: { icon: '⊕', color: 'bg-red-100 text-red-700 border-red-200', explorer: 'https://optimistic.etherscan.io' },
  Base: { icon: '◉', color: 'bg-indigo-100 text-indigo-700 border-indigo-200', explorer: 'https://basescan.org' },
};

function wallet(addr: string, shares: number, locked: number, cur: number, cost: number, nav: number, div: number, subAt: string, nextUnlock: string, nextShares: number, contract: string, tx: string, explorer: string): WalletHolding {
  const pnl = cur - cost;
  return {
    address: addr, shortAddress: `${addr.slice(0, 6)}...${addr.slice(-4)}`,
    shares, lockedShares: locked, currentValue: cur, costBasis: cost,
    unrealizedPnL: pnl, unrealizedPnLPercent: cost > 0 ? (pnl / cost) * 100 : 0,
    contractAddress: contract, txHash: tx, subscribedAt: subAt,
    chainExplorerUrl: explorer, nav, navChange24h: +(Math.random() * 0.3).toFixed(2),
    dividendEarned: div, nextUnlockDate: nextUnlock, nextUnlockShares: nextShares,
  };
}

const MOCK_CHAIN_DATA: Record<string, ChainHolding[]> = {
  // h1 - 全球美元货币市场基金 (MMF-USD) - multi-chain
  h1: [
    {
      chain: 'Ethereum', chainIcon: CHAIN_STYLES.Ethereum.icon, chainColor: CHAIN_STYLES.Ethereum.color,
      totalShares: 35000, totalValue: 35819, totalPnL: 819,
      wallets: [
        wallet('0x742d35Cc6634C0532925a3b844Bc9e7595f2bD38', 20000, 2000, 20468, 19600, 1.0234, 420, '2025-01-15', '2025-07-01', 1000, '0xa1b2c3d4e5f6789012345678901234567890abcd', '0xsub001...abc', CHAIN_STYLES.Ethereum.explorer),
        wallet('0x8ba1f109551bD432803012645Ac136ddd64DBA72', 15000, 0, 15351, 14700, 1.0234, 315, '2025-02-20', '-', 0, '0xa1b2c3d4e5f6789012345678901234567890abcd', '0xsub002...def', CHAIN_STYLES.Ethereum.explorer),
      ],
    },
    {
      chain: 'Polygon', chainIcon: CHAIN_STYLES.Polygon.icon, chainColor: CHAIN_STYLES.Polygon.color,
      totalShares: 15000, totalValue: 15351, totalPnL: 351,
      wallets: [
        wallet('0x5e6F8a9B0c1D2e3F4a5B6c7D8e9F0a1B2C3d4E5f', 15000, 1500, 15351, 15000, 1.0234, 210, '2025-03-10', '2025-09-01', 1500, '0xc3d4e5f6a7b8901234567890abcdef1234567890', '0xsub003...ghi', CHAIN_STYLES.Polygon.explorer),
      ],
    },
  ],
  // h2 - 亚太投资级债券基金 (AP-IGBF)
  h2: [
    {
      chain: 'Polygon', chainIcon: CHAIN_STYLES.Polygon.icon, chainColor: CHAIN_STYLES.Polygon.color,
      totalShares: 800, totalValue: 8448, totalPnL: 1200,
      wallets: [
        wallet('0xAb58CDE901234567890abcdef1234567890eC9B', 500, 100, 5280, 4800, 10.56, 280, '2025-01-20', '2025-08-01', 100, '0xd4e5f6a7b8c901234567890abcdef12345678901', '0xsub101...pqr', CHAIN_STYLES.Polygon.explorer),
        wallet('0x1234567890abcdef1234567890abcdef12345678', 300, 0, 3168, 2400, 10.56, 168, '2025-03-05', '-', 0, '0xd4e5f6a7b8c901234567890abcdef12345678901', '0xsub102...stu', CHAIN_STYLES.Polygon.explorer),
      ],
    },
    {
      chain: 'Ethereum', chainIcon: CHAIN_STYLES.Ethereum.icon, chainColor: CHAIN_STYLES.Ethereum.color,
      totalShares: 200, totalValue: 2112, totalPnL: 320,
      wallets: [
        wallet('0x9i0J1k2L3m4N5o6P7q8R9s0T1u2V3w4X5y6Z7a8B', 200, 50, 2112, 1792, 10.56, 112, '2025-02-10', '2025-06-01', 50, '0xd4e5f6a7b8c901234567890abcdef12345678901', '0xsub103...vwx', CHAIN_STYLES.Ethereum.explorer),
      ],
    },
  ],
  // h3 - 标普500指数ETF (SP500-ETF)
  h3: [
    {
      chain: 'Ethereum', chainIcon: CHAIN_STYLES.Ethereum.icon, chainColor: CHAIN_STYLES.Ethereum.color,
      totalShares: 200, totalValue: 9156, totalPnL: 1156,
      wallets: [
        wallet('0xCd9012345678abcdef1234567890abcdef12345678', 120, 30, 5494, 4800, 45.78, 275, '2025-01-05', '2025-07-15', 30, '0xe5f6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8', '0xsub201...abc', CHAIN_STYLES.Ethereum.explorer),
        wallet('0xDe0123456789abcdef1234567890abcdef12345679', 80, 0, 3662, 3200, 45.78, 183, '2025-02-28', '-', 0, '0xe5f6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8', '0xsub202...def', CHAIN_STYLES.Ethereum.explorer),
      ],
    },
  ],
  // h4 - 绿色能源基础设施基金 (GEIF)
  h4: [
    {
      chain: 'Arbitrum', chainIcon: CHAIN_STYLES.Arbitrum.icon, chainColor: CHAIN_STYLES.Arbitrum.color,
      totalShares: 50, totalValue: 5000, totalPnL: 425,
      wallets: [
        wallet('0xEf1234567890abcdef1234567890abcdef1234567a', 50, 10, 5000, 4575, 100.00, 213, '2025-01-25', '2025-10-01', 10, '0xf6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f809', '0xsub301...ghi', CHAIN_STYLES.Arbitrum.explorer),
      ],
    },
  ],
  // h5 - 科技创新股权基金 (TIEF) - institutional
  h5: [
    {
      chain: 'Ethereum', chainIcon: CHAIN_STYLES.Ethereum.icon, chainColor: CHAIN_STYLES.Ethereum.color,
      totalShares: 600, totalValue: 15180, totalPnL: 2280,
      wallets: [
        wallet('0xFa2345678901abcdef1234567890abcdef1234567b', 400, 80, 10120, 8800, 25.30, 680, '2025-01-10', '2025-08-01', 80, '0x07a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f80a', '0xsub401...jkl', CHAIN_STYLES.Ethereum.explorer),
        wallet('0x0b3456789012abcdef1234567890abcdef1234567c', 200, 0, 5060, 4100, 25.30, 340, '2025-03-15', '-', 0, '0x07a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f80a', '0xsub402...mno', CHAIN_STYLES.Ethereum.explorer),
      ],
    },
    {
      chain: 'Optimism', chainIcon: CHAIN_STYLES.Optimism.icon, chainColor: CHAIN_STYLES.Optimism.color,
      totalShares: 400, totalValue: 10120, totalPnL: 1520,
      wallets: [
        wallet('0x1c4567890123abcdef1234567890abcdef1234567d', 400, 100, 10120, 8600, 25.30, 680, '2025-02-05', '2025-09-01', 100, '0x18b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f80b1', '0xsub403...pqr', CHAIN_STYLES.Optimism.explorer),
      ],
    },
  ],
};

// Lock schedule with wallet info
const MOCK_LOCK_SCHEDULES: Record<string, LockScheduleItem[]> = {
  h1: [
    { date: '2025-04-01', shares: 1000, released: true, wallet: '0x742d...bD38', chain: 'Ethereum' },
    { date: '2025-05-01', shares: 1000, released: true, wallet: '0x742d...bD38', chain: 'Ethereum' },
    { date: '2025-07-01', shares: 1000, released: false, wallet: '0x742d...bD38', chain: 'Ethereum' },
    { date: '2025-09-01', shares: 1500, released: false, wallet: '0x5e6F...4E5f', chain: 'Polygon' },
    { date: '2025-10-01', shares: 1000, released: false, wallet: '0x742d...bD38', chain: 'Ethereum' },
  ],
  h2: [
    { date: '2025-04-01', shares: 50, released: true, wallet: '0xAb58...eC9B', chain: 'Polygon' },
    { date: '2025-06-01', shares: 50, released: false, wallet: '0x9i0J...7a8B', chain: 'Ethereum' },
    { date: '2025-08-01', shares: 100, released: false, wallet: '0xAb58...eC9B', chain: 'Polygon' },
    { date: '2025-10-01', shares: 50, released: false, wallet: '0x9i0J...7a8B', chain: 'Ethereum' },
  ],
  h3: [
    { date: '2025-06-15', shares: 30, released: false, wallet: '0xCd90...5678', chain: 'Ethereum' },
    { date: '2025-09-15', shares: 30, released: false, wallet: '0xCd90...5678', chain: 'Ethereum' },
  ],
  h4: [
    { date: '2025-07-01', shares: 5, released: false, wallet: '0xEf12...567a', chain: 'Arbitrum' },
    { date: '2025-10-01', shares: 5, released: false, wallet: '0xEf12...567a', chain: 'Arbitrum' },
  ],
  h5: [
    { date: '2025-05-01', shares: 80, released: true, wallet: '0xFa23...567b', chain: 'Ethereum' },
    { date: '2025-08-01', shares: 80, released: false, wallet: '0xFa23...567b', chain: 'Ethereum' },
    { date: '2025-09-01', shares: 100, released: false, wallet: '0x1c45...567d', chain: 'Optimism' },
    { date: '2025-11-01', shares: 80, released: false, wallet: '0xFa23...567b', chain: 'Ethereum' },
    { date: '2025-12-01', shares: 100, released: false, wallet: '0x1c45...567d', chain: 'Optimism' },
  ],
};

// Dividend history with per-share detail
const MOCK_DIVIDEND_HISTORY: Record<string, DividendRecord[]> = {
  h1: [
    { date: '2025-04-01', amount: 525.00, shares: 50000, perShare: 0.0105, status: 'paid', txHash: '0xdiv001...abc', chain: 'Ethereum' },
    { date: '2025-03-01', amount: 490.00, shares: 45000, perShare: 0.0109, status: 'paid', txHash: '0xdiv002...def', chain: 'Ethereum' },
    { date: '2025-02-01', amount: 450.00, shares: 40000, perShare: 0.0113, status: 'paid', txHash: '0xdiv003...ghi', chain: 'Polygon' },
    { date: '2025-01-01', amount: 420.00, shares: 35000, perShare: 0.0120, status: 'paid', txHash: '0xdiv004...jkl', chain: 'Ethereum' },
  ],
  h2: [
    { date: '2025-04-01', amount: 56.00, shares: 1000, perShare: 0.056, status: 'paid', txHash: '0xdiv101...mno', chain: 'Polygon' },
    { date: '2025-03-01', amount: 53.00, shares: 800, perShare: 0.0663, status: 'paid', txHash: '0xdiv102...pqr', chain: 'Ethereum' },
    { date: '2025-02-01', amount: 48.00, shares: 700, perShare: 0.0686, status: 'paid', txHash: '0xdiv103...stu', chain: 'Polygon' },
  ],
  h3: [
    { date: '2025-03-15', amount: 230.00, shares: 200, perShare: 1.15, status: 'paid', txHash: '0xdiv201...vwx', chain: 'Ethereum' },
    { date: '2025-02-15', amount: 220.00, shares: 180, perShare: 1.22, status: 'paid', txHash: '0xdiv202...yza', chain: 'Ethereum' },
  ],
  h4: [
    { date: '2025-03-01', amount: 35.42, shares: 50, perShare: 0.7083, status: 'paid', txHash: '0xdiv301...bcd', chain: 'Arbitrum' },
    { date: '2025-02-01', amount: 33.33, shares: 50, perShare: 0.6667, status: 'paid', txHash: '0xdiv302...efg', chain: 'Arbitrum' },
  ],
  h5: [
    { date: '2025-04-01', amount: 380.00, shares: 1000, perShare: 0.38, status: 'paid', txHash: '0xdiv401...hij', chain: 'Ethereum' },
    { date: '2025-03-01', amount: 350.00, shares: 800, perShare: 0.4375, status: 'paid', txHash: '0xdiv402...klm', chain: 'Optimism' },
    { date: '2025-02-01', amount: 310.00, shares: 600, perShare: 0.5167, status: 'paid', txHash: '0xdiv403...nop', chain: 'Ethereum' },
  ],
};

// NAV history for chart
const MOCK_NAV_HISTORY: Record<string, NAVHistoryPoint[]> = {
  h1: [
    { date: '2024-12', nav: 1.0050 }, { date: '2025-01', nav: 1.0102 },
    { date: '2025-02', nav: 1.0155 }, { date: '2025-03', nav: 1.0201 },
    { date: '2025-04', nav: 1.0234 },
  ],
  h2: [
    { date: '2024-12', nav: 10.10 }, { date: '2025-01', nav: 10.25 },
    { date: '2025-02', nav: 10.35 }, { date: '2025-03', nav: 10.45 },
    { date: '2025-04', nav: 10.56 },
  ],
  h3: [
    { date: '2024-12', nav: 40.50 }, { date: '2025-01', nav: 42.10 },
    { date: '2025-02', nav: 43.80 }, { date: '2025-03', nav: 44.90 },
    { date: '2025-04', nav: 45.78 },
  ],
  h4: [
    { date: '2024-12', nav: 95.00 }, { date: '2025-01', nav: 96.50 },
    { date: '2025-02', nav: 97.80 }, { date: '2025-03', nav: 99.20 },
    { date: '2025-04', nav: 100.00 },
  ],
  h5: [
    { date: '2024-12', nav: 21.50 }, { date: '2025-01', nav: 22.80 },
    { date: '2025-02', nav: 23.50 }, { date: '2025-03', nav: 24.60 },
    { date: '2025-04', nav: 25.30 },
  ],
};

// Trade records
const MOCK_TRADE_RECORDS: Record<string, TradeRecord[]> = {
  h1: [
    { id: 't1', type: 'subscribe', date: '2025-01-15', amount: 20000, shares: 19704, nav: 1.0150, status: 'confirmed', chain: 'Ethereum', wallet: '0x742d...bD38', txHash: '0xsub001...abc' },
    { id: 't2', type: 'subscribe', date: '2025-02-20', amount: 15000, shares: 14700, nav: 1.0204, status: 'confirmed', chain: 'Ethereum', wallet: '0x8ba1...DBA72', txHash: '0xsub002...def' },
    { id: 't3', type: 'dividend', date: '2025-03-01', amount: 490.00, shares: 0, nav: 0, status: 'confirmed', chain: 'Ethereum', wallet: '-', txHash: '0xdiv002...def' },
    { id: 't4', type: 'subscribe', date: '2025-03-10', amount: 15000, shares: 14700, nav: 1.0204, status: 'confirmed', chain: 'Polygon', wallet: '0x5e6F...4E5f', txHash: '0xsub003...ghi' },
    { id: 't5', type: 'redeem', date: '2025-03-20', amount: 5000, shares: 4900, nav: 1.0204, status: 'pending', chain: 'Ethereum', wallet: '0x742d...bD38', txHash: '0xred001...jkl' },
    { id: 't6', type: 'subscribe', date: '2025-04-05', amount: 10000, shares: 9800, nav: 1.0204, status: 'confirmed', chain: 'Ethereum', wallet: '0x742d...bD38', txHash: '0xsub004...mno' },
  ],
  h2: [
    { id: 't7', type: 'subscribe', date: '2025-01-20', amount: 5000, shares: 483, nav: 10.35, status: 'confirmed', chain: 'Polygon', wallet: '0xAb58...eC9B', txHash: '0xsub101...pqr' },
    { id: 't8', type: 'subscribe', date: '2025-02-10', amount: 2000, shares: 192, nav: 10.42, status: 'confirmed', chain: 'Ethereum', wallet: '0x9i0J...7a8B', txHash: '0xsub103...vwx' },
    { id: 't9', type: 'dividend', date: '2025-03-01', amount: 56.00, shares: 0, nav: 0, status: 'confirmed', chain: 'Polygon', wallet: '-', txHash: '0xdiv101...mno' },
    { id: 't10', type: 'subscribe', date: '2025-03-05', amount: 3000, shares: 287, nav: 10.45, status: 'confirmed', chain: 'Polygon', wallet: '0x1234...5678', txHash: '0xsub102...stu' },
  ],
  h3: [
    { id: 't11', type: 'subscribe', date: '2025-01-05', amount: 6000, shares: 143, nav: 42.00, status: 'confirmed', chain: 'Ethereum', wallet: '0xCd90...5678', txHash: '0xsub201...abc' },
    { id: 't12', type: 'subscribe', date: '2025-02-28', amount: 3500, shares: 80, nav: 43.75, status: 'confirmed', chain: 'Ethereum', wallet: '0xDe01...5679', txHash: '0xsub202...def' },
    { id: 't13', type: 'dividend', date: '2025-03-15', amount: 230.00, shares: 0, nav: 0, status: 'confirmed', chain: 'Ethereum', wallet: '-', txHash: '0xdiv201...vwx' },
  ],
  h4: [
    { id: 't14', type: 'subscribe', date: '2025-01-25', amount: 5000, shares: 50, nav: 100.00, status: 'confirmed', chain: 'Arbitrum', wallet: '0xEf12...567a', txHash: '0xsub301...ghi' },
    { id: 't15', type: 'dividend', date: '2025-03-01', amount: 35.42, shares: 0, nav: 0, status: 'confirmed', chain: 'Arbitrum', wallet: '-', txHash: '0xdiv301...bcd' },
  ],
  h5: [
    { id: 't16', type: 'subscribe', date: '2025-01-10', amount: 15000, shares: 660, nav: 22.73, status: 'confirmed', chain: 'Ethereum', wallet: '0xFa23...567b', txHash: '0xsub401...jkl' },
    { id: 't17', type: 'subscribe', date: '2025-02-05', amount: 10000, shares: 400, nav: 25.00, status: 'confirmed', chain: 'Optimism', wallet: '0x1c45...567d', txHash: '0xsub403...pqr' },
    { id: 't18', type: 'dividend', date: '2025-03-01', amount: 350.00, shares: 0, nav: 0, status: 'confirmed', chain: 'Optimism', wallet: '-', txHash: '0xdiv402...klm' },
    { id: 't19', type: 'subscribe', date: '2025-03-15', amount: 5000, shares: 200, nav: 25.00, status: 'confirmed', chain: 'Ethereum', wallet: '0x0b34...567c', txHash: '0xsub402...mno' },
  ],
};

// ─── Asset risk & metadata ───
interface AssetMeta {
  riskLevel: string;
  riskColor: string;
  assetType: string;
  assetTypeLabel: string;
  issuer: string;
  apy: number;
  lockPeriod: string;
  nextDivendDate: string;
  totalAUM: string;
  maturityDate: string;
}

const MOCK_ASSET_META: Record<string, AssetMeta> = {
  h1: {
    riskLevel: '低风险', riskColor: 'bg-green-100 text-green-700',
    assetType: 'money_market_fund', assetTypeLabel: '货币市场基金',
    issuer: 'BlackRock Asset Management', apy: 5.25, lockPeriod: '90天',
    nextDivendDate: '2025-05-01', totalAUM: '$125M', maturityDate: '2027-12-31',
  },
  h2: {
    riskLevel: '中风险', riskColor: 'bg-amber-100 text-amber-700',
    assetType: 'bond_fund', assetTypeLabel: '债券基金',
    issuer: 'Fidelity Investments', apy: 6.80, lockPeriod: '180天',
    nextDivendDate: '2025-05-01', totalAUM: '$87M', maturityDate: '2028-06-30',
  },
  h3: {
    riskLevel: '高风险', riskColor: 'bg-red-100 text-red-700',
    assetType: 'equity_fund', assetTypeLabel: '股票基金',
    issuer: 'Vanguard Group', apy: 12.50, lockPeriod: '365天',
    nextDivendDate: '2025-06-15', totalAUM: '$312M', maturityDate: '2030-12-31',
  },
  h4: {
    riskLevel: '中风险', riskColor: 'bg-amber-100 text-amber-700',
    assetType: 'infrastructure', assetTypeLabel: '基础设施基金',
    issuer: 'Brookfield Asset Management', apy: 8.50, lockPeriod: '270天',
    nextDivendDate: '2025-06-01', totalAUM: '$56M', maturityDate: '2029-06-30',
  },
  h5: {
    riskLevel: '高风险', riskColor: 'bg-red-100 text-red-700',
    assetType: 'equity_fund', assetTypeLabel: '股权基金',
    issuer: 'Sequoia Capital', apy: 18.20, lockPeriod: '730天',
    nextDivendDate: '2025-05-01', totalAUM: '$45M', maturityDate: '2031-12-31',
  },
};

export default function PortfolioPage() {
  const { t } = useI18n();
  const { positions, isLoading, refresh } = useInvestorData();
  const [selectedPosition, setSelectedPosition] = useState<string | null>(null);

  const loading = isLoading;

  if (loading) {
    return <PortfolioSkeleton />;
  }

  // Calculate totals
  const totalValue = positions.reduce((sum, p) => sum + p.currentValue, 0);
  const totalCost = positions.reduce((sum, p) => sum + p.totalCost, 0);
  const totalPnL = totalValue - totalCost;
  const totalPnLPercent = totalCost > 0 ? (totalPnL / totalCost) * 100 : 0;
  const totalDividends = positions.reduce((sum, p) => sum + p.dividendsReceived, 0);
  const totalLockedValue = positions.reduce((sum, p) => {
    return sum + (p.lockedShares * p.currentValue / p.totalShares);
  }, 0);
  const totalAvailableValue = totalValue - totalLockedValue;

  // Pie chart data
  const pieData = positions.map((p) => ({
    name: p.assetCode,
    value: p.currentValue,
    percentage: totalValue > 0 ? (p.currentValue / totalValue) * 100 : 0,
  }));

  // Selected position detail
  const selectedPos = selectedPosition ? positions.find(p => p.id === selectedPosition) : null;

  if (selectedPos) {
    return (
      <PositionDetailView
        position={selectedPos}
        onBack={() => setSelectedPosition(null)}
        chainData={(MOCK_CHAIN_DATA[selectedPos.id] || []).filter(c => c.wallets.length > 0)}
        lockSchedule={MOCK_LOCK_SCHEDULES[selectedPos.id] || []}
        dividendHistory={MOCK_DIVIDEND_HISTORY[selectedPos.id] || []}
        navHistory={MOCK_NAV_HISTORY[selectedPos.id] || []}
        tradeRecords={MOCK_TRADE_RECORDS[selectedPos.id] || []}
        assetMeta={MOCK_ASSET_META[selectedPos.id] || { riskLevel: '中风险', riskColor: 'bg-amber-100 text-amber-700', assetType: 'other', assetTypeLabel: '其他', issuer: 'Unknown', apy: 0, lockPeriod: '-', nextDivendDate: '-', totalAUM: '-', maturityDate: '-' }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.investor.myPortfolio}</h1>
          <p className="text-gray-500 mt-1">
            {t.investor.viewDetailedHoldings}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            {t.common.export}
          </Button>
          <Button variant="outline" className="gap-2" onClick={refresh}>
            <RefreshCw className="h-4 w-4" />
            刷新
          </Button>
        </div>
      </div>

      {/* Summary Cards - 6 metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Wallet className="h-4 w-4" />
              总资产
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-gray-900">
              {formatCurrency(totalValue)}
            </div>
            <p className="text-sm text-gray-500">{positions.length} 项资产</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              {totalPnL >= 0 ? (
                <TrendingUp className="h-4 w-4 text-green-500" />
              ) : (
                <TrendingDown className="h-4 w-4 text-red-500" />
              )}
              总收益
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className={`text-xl font-bold ${totalPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {totalPnL >= 0 ? '+' : ''}{formatCurrency(totalPnL)}
            </div>
            <p className={`text-sm ${totalPnLPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {formatPercent(totalPnLPercent)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <CircleDollarSign className="h-4 w-4" />
              累计分红
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-green-600">
              {formatCurrency(totalDividends)}
            </div>
            <p className="text-sm text-gray-500">已到账</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-amber-500" />
              锁仓中
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-amber-600">
              {formatCurrency(totalLockedValue)}
            </div>
            <p className="text-sm text-gray-500">待释放</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-500" />
              可用市值
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-gray-900">
              {formatCurrency(totalAvailableValue)}
            </div>
            <p className="text-sm text-gray-500">可赎回</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-purple-500" />
              多链覆盖
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold text-gray-900">
              {new Set(positions.flatMap(p => (MOCK_CHAIN_DATA[p.id] || []).map(c => c.chain))).size}
            </div>
            <p className="text-sm text-gray-500">条公链</p>
          </CardContent>
        </Card>
      </div>

      {/* Asset Allocation Bar */}
      <Card className="border-0 shadow-lg">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">资产配置分布</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex h-4 rounded-full overflow-hidden mb-3">
            {pieData.map((item, idx) => (
              <div
                key={item.name}
                className="transition-all duration-500"
                style={{
                  width: `${item.percentage}%`,
                  backgroundColor: COLORS[idx % COLORS.length],
                }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-4">
            {pieData.map((item, idx) => (
              <div key={item.name} className="flex items-center gap-2 text-sm">
                <div className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                <span className="font-medium">{item.name}</span>
                <span className="text-gray-500">{formatCurrency(item.value)}</span>
                <Badge variant="outline" className="text-xs">{formatPercent(item.percentage)}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Holdings List */}
      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle>{t.investor.holdings}</CardTitle>
          <CardDescription>点击查看持仓详情（按链维度展示多钱包持仓）</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {positions.map((position) => {
              const chainData = MOCK_CHAIN_DATA[position.id] || [];
              const totalWallets = chainData.reduce((sum, c) => sum + c.wallets.length, 0);
              const chains = chainData.map(c => c.chain);
              const assetMeta = MOCK_ASSET_META[position.id] || MOCK_ASSET_META['1'];
              const chainPnL = chainData.reduce((sum, c) => sum + c.totalPnL, 0);
              return (
                <div
                  key={position.id}
                  className="py-4 cursor-pointer hover:bg-muted/50 transition-colors px-2 rounded-lg"
                  onClick={() => setSelectedPosition(position.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-sm">
                        {position.assetCode.substring(0, 2)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900">{position.assetCode}</p>
                          <span className="text-sm text-gray-500">- {position.assetName}</span>
                          <Badge className={cn('text-xs', assetMeta.riskColor)} variant="outline">
                            {assetMeta.riskLevel}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-xs text-gray-500">{assetMeta.assetTypeLabel}</span>
                          <span className="text-gray-300">|</span>
                          {chains.map(chain => (
                            <Badge key={chain} variant="outline" className="text-xs">
                              {chain}
                            </Badge>
                          ))}
                          <span className="text-xs text-gray-400">
                            {totalWallets} 个钱包
                          </span>
                          <span className="text-xs text-green-600">
                            APY {assetMeta.apy}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="hidden md:flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-xs text-gray-500">持有份额</p>
                        <p className="font-medium">{formatNumber(position.totalShares, 2)}</p>
                        {position.lockedShares > 0 && (
                          <p className="text-xs text-amber-600">
                            {formatNumber(position.lockedShares, 2)} 锁仓
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">当前市值</p>
                        <p className="font-medium">{formatCurrency(position.currentValue)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">未实现盈亏</p>
                        <p className={`font-medium ${position.unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {position.unrealizedPnL >= 0 ? '+' : ''}
                          {formatCurrency(position.unrealizedPnL)}
                        </p>
                        <p className={`text-xs ${position.unrealizedPnLPercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatPercent(position.unrealizedPnLPercent)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">累计分红</p>
                        <p className="font-medium text-green-600">+{formatCurrency(position.dividendsReceived)}</p>
                      </div>
                    </div>

                    <ChevronRight className="h-5 w-5 text-gray-400" />
                  </div>

                  {/* Mobile stats */}
                  <div className="flex md:hidden items-center gap-4 mt-2 pl-16">
                    <span className="text-sm">
                      <span className="text-gray-500">市值:</span>{' '}
                      <span className="font-medium">{formatCurrency(position.currentValue)}</span>
                    </span>
                    <span className="text-sm">
                      <span className="text-gray-500">盈亏:</span>{' '}
                      <span className={`font-medium ${position.unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {position.unrealizedPnL >= 0 ? '+' : ''}{formatCurrency(position.unrealizedPnL)}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}

            {positions.length === 0 && (
              <div className="py-12 text-center text-gray-500">
                暂无持仓数据
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Performance Summary */}
      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle>{t.investor.performanceSummary}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {positions.map((position) => {
              const assetMeta = MOCK_ASSET_META[position.id] || MOCK_ASSET_META['1'];
              const chainData = MOCK_CHAIN_DATA[position.id] || [];
              const totalWallets = chainData.reduce((sum, c) => sum + c.wallets.length, 0);
              return (
                <div
                  key={position.id}
                  className="p-4 rounded-lg border border-gray-100 hover:border-blue-200 transition-colors cursor-pointer"
                  onClick={() => setSelectedPosition(position.id)}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-8 w-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xs">
                      {position.assetCode.substring(0, 2)}
                    </div>
                    <span className="font-medium">{position.assetCode}</span>
                    <Badge className={cn('text-xs ml-auto', assetMeta.riskColor)} variant="outline">
                      {assetMeta.riskLevel}
                    </Badge>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">持有份额</span>
                      <span>{formatNumber(position.totalShares, 2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">成本基础</span>
                      <span>{formatCurrency(position.totalCost)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">当前市值</span>
                      <span className="font-medium">{formatCurrency(position.currentValue)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">累计分红</span>
                      <span className="text-green-600">+{formatCurrency(position.dividendsReceived)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">APY</span>
                      <span className="text-green-600 font-medium">{assetMeta.apy}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">多链/钱包</span>
                      <span>{chainData.length} 链 / {totalWallets} 钱包</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-gray-100">
                      <span className="font-medium">未实现盈亏</span>
                      <span className={`font-medium ${
                        position.unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {position.unrealizedPnL >= 0 ? '+' : ''}
                        {formatCurrency(position.unrealizedPnL)} ({formatPercent(position.unrealizedPnLPercent)})
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ===================== Position Detail View =====================
interface PositionDetailViewProps {
  position: {
    id: string;
    assetId: string;
    assetCode: string;
    assetName: string;
    totalShares: number;
    lockedShares: number;
    totalCost: number;
    currentValue: number;
    unrealizedPnL: number;
    unrealizedPnLPercent: number;
    dividendsReceived: number;
  };
  onBack: () => void;
  chainData: ChainHolding[];
  lockSchedule: LockScheduleItem[];
  dividendHistory: DividendRecord[];
  navHistory: NAVHistoryPoint[];
  tradeRecords: TradeRecord[];
  assetMeta: AssetMeta;
}

function PositionDetailView({ position, onBack, chainData, lockSchedule, dividendHistory, navHistory, tradeRecords, assetMeta }: PositionDetailViewProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState('holdings');
  const totalWallets = chainData.reduce((sum, c) => sum + c.wallets.length, 0);
  const totalChainValue = chainData.reduce((sum, c) => sum + c.totalValue, 0);
  const totalChainPnL = chainData.reduce((sum, c) => sum + c.totalPnL, 0);
  const availableShares = position.totalShares - position.lockedShares;
  const lockProgress = position.totalShares > 0 ? ((position.totalShares - position.lockedShares) / position.totalShares) * 100 : 100;

  const chainColors: Record<string, string> = {
    Ethereum: 'bg-blue-100 text-blue-700 border-blue-200',
    Polygon: 'bg-purple-100 text-purple-700 border-purple-200',
    Arbitrum: 'bg-sky-100 text-sky-700 border-sky-200',
    Optimism: 'bg-red-100 text-red-700 border-red-200',
    Base: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">{position.assetCode} 持仓详情</h1>
              <Badge className={cn('text-xs', assetMeta.riskColor)} variant="outline">{assetMeta.riskLevel}</Badge>
              <Badge className="text-xs bg-blue-50 text-blue-700" variant="outline">{assetMeta.assetTypeLabel}</Badge>
            </div>
            <p className="text-gray-500 mt-1">{position.assetName} · {assetMeta.issuer}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/investor/subscribe/${position.assetId}`}>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              认购
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards - 8 metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-slate-900 to-slate-800 text-white border-0 shadow-xl">
          <CardContent className="p-4">
            <p className="text-sm text-slate-400">当前市值</p>
            <p className="text-2xl font-bold">{formatCurrency(position.currentValue)}</p>
            <div className="flex items-center gap-1 mt-1">
              {position.unrealizedPnL >= 0 ? (
                <TrendingUp className="h-3 w-3 text-emerald-400" />
              ) : (
                <TrendingDown className="h-3 w-3 text-red-400" />
              )}
              <span className={position.unrealizedPnL >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                {position.unrealizedPnL >= 0 ? '+' : ''}{formatPercent(position.unrealizedPnLPercent)}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500">总份额</p>
            <p className="text-2xl font-bold">{formatNumber(position.totalShares, 2)}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-green-600">{formatNumber(availableShares, 2)} 可用</span>
              <span className="text-xs text-amber-600">{formatNumber(position.lockedShares, 2)} 锁仓</span>
            </div>
            <Progress value={lockProgress} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500">未实现盈亏</p>
            <p className={`text-2xl font-bold ${position.unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {position.unrealizedPnL >= 0 ? '+' : ''}{formatCurrency(position.unrealizedPnL)}
            </p>
            <p className="text-sm text-gray-500 mt-1">成本 {formatCurrency(position.totalCost)}</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardContent className="p-4">
            <p className="text-sm text-green-700">累计分红</p>
            <p className="text-2xl font-bold text-green-600">{formatCurrency(position.dividendsReceived)}</p>
            <p className="text-sm text-green-600/70 mt-1">APY {assetMeta.apy}% · 下次 {assetMeta.nextDivendDate}</p>
          </CardContent>
        </Card>
      </div>

      {/* Extra Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm">
              <Layers className="h-3.5 w-3.5" />
              多链覆盖
            </div>
            <p className="text-lg font-bold mt-1">{chainData.length} 条链 / {totalWallets} 个钱包</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm">
              <Target className="h-3.5 w-3.5" />
              资产类型
            </div>
            <p className="text-lg font-bold mt-1">{assetMeta.assetTypeLabel}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm">
              <Timer className="h-3.5 w-3.5" />
              锁仓期
            </div>
            <p className="text-lg font-bold mt-1">{assetMeta.lockPeriod}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm">
              <Globe className="h-3.5 w-3.5" />
              基金总规模
            </div>
            <p className="text-lg font-bold mt-1">{assetMeta.totalAUM}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="holdings" className="gap-1">
            <Layers className="h-3.5 w-3.5" /> 多链钱包持仓
          </TabsTrigger>
          <TabsTrigger value="locks" className="gap-1">
            <Lock className="h-3.5 w-3.5" /> 锁仓释放
          </TabsTrigger>
          <TabsTrigger value="dividends" className="gap-1">
            <CircleDollarSign className="h-3.5 w-3.5" /> 分红记录
          </TabsTrigger>
          <TabsTrigger value="trades" className="gap-1">
            <Activity className="h-3.5 w-3.5" /> 交易记录
          </TabsTrigger>
          <TabsTrigger value="nav" className="gap-1">
            <BarChart3 className="h-3.5 w-3.5" /> NAV走势
          </TabsTrigger>
          <TabsTrigger value="info" className="gap-1">
            <Info className="h-3.5 w-3.5" /> 产品信息
          </TabsTrigger>
        </TabsList>

        {/* Holdings by Chain */}
        <TabsContent value="holdings" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              {chainData.length} 条链 / {totalWallets} 个钱包 · 总市值 {formatCurrency(totalChainValue)}
            </p>
            <div className="flex items-center gap-2">
              {chainData.map(c => (
                <Badge key={c.chain} className={cn('text-xs', chainColors[c.chain] || 'bg-gray-100 text-gray-700')} variant="outline">
                  {c.chain} {c.wallets.length} 钱包
                </Badge>
              ))}
            </div>
          </div>

          {chainData.map((chain) => (
            <Card key={chain.chain} className="overflow-hidden">
              <CardHeader className="pb-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{chain.chainIcon}</span>
                    <div>
                      <CardTitle className="text-base">{chain.chain}</CardTitle>
                      <p className="text-xs text-gray-500">{chain.wallets.length} 个钱包 · {formatNumber(chain.totalShares, 2)} 份额</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="text-right">
                      <p className="text-xs text-gray-500">总市值</p>
                      <p className="font-medium">{formatCurrency(chain.totalValue)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-500">链上盈亏</p>
                      <p className="font-medium text-green-600">+{formatCurrency(chain.totalPnL)}</p>
                    </div>
                    <Badge className={cn('text-xs', chainColors[chain.chain] || 'bg-gray-100 text-gray-700')} variant="outline">
                      {chain.chain}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {chain.wallets.map((wallet, idx) => (
                  <div key={wallet.address} className={cn('p-4', idx > 0 && 'border-t')}>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Wallet className="h-4 w-4 text-gray-400" />
                        <code className="text-sm font-mono bg-muted px-2 py-0.5 rounded">{wallet.shortAddress}</code>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard?.writeText(wallet.address)}>
                          <Copy className="h-3 w-3" />
                        </Button>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <a href={`${wallet.chainExplorerUrl}/address/${wallet.address}`} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}>
                                <ExternalLink className="h-3 w-3 text-gray-400 hover:text-blue-500" />
                              </a>
                            </TooltipTrigger>
                            <TooltipContent>在链上浏览器查看</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      <div className="flex items-center gap-2">
                        <Link href={`/investor/subscribe/${position.assetId}`}>
                          <Button size="sm" variant="outline" className="gap-1 h-7 text-xs">
                            认购
                          </Button>
                        </Link>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 text-sm">
                      <div>
                        <p className="text-gray-500 text-xs">持有份额</p>
                        <p className="font-medium">{formatNumber(wallet.shares, 4)}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">锁仓份额</p>
                        <p className="font-medium text-amber-600">{wallet.lockedShares > 0 ? formatNumber(wallet.lockedShares, 4) : '-'}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">当前市值</p>
                        <p className="font-medium">{formatCurrency(wallet.currentValue)}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">成本基础</p>
                        <p className="font-medium">{formatCurrency(wallet.costBasis)}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">未实现盈亏</p>
                        <p className={`font-medium ${wallet.unrealizedPnL >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {wallet.unrealizedPnL >= 0 ? '+' : ''}{formatCurrency(wallet.unrealizedPnL)} ({formatPercent(wallet.unrealizedPnLPercent)})
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">合约地址</p>
                        <a href={`${wallet.chainExplorerUrl}/address/${wallet.contractAddress}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue-500 hover:text-blue-700" onClick={e => e.stopPropagation()}>
                          <code className="text-xs font-mono">{wallet.contractAddress.slice(0, 10)}...{wallet.contractAddress.slice(-6)}</code>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 text-sm mt-2 pt-2 border-t border-gray-50">
                      <div>
                        <p className="text-gray-500 text-xs">NAV</p>
                        <p className="font-medium">${wallet.nav.toFixed(4)} <span className={wallet.navChange24h >= 0 ? 'text-green-600' : 'text-red-600'}>({wallet.navChange24h >= 0 ? '+' : ''}{wallet.navChange24h})</span></p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">累计分红</p>
                        <p className="font-medium text-green-600">+{formatCurrency(wallet.dividendEarned)}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">下次解锁</p>
                        <p className="font-medium">{wallet.nextUnlockDate !== '-' ? `${wallet.nextUnlockDate} (${wallet.nextUnlockShares}份)` : '-'}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">认购日期</p>
                        <p className="font-medium">{wallet.subscribedAt}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">链上TX</p>
                        <a href={`${wallet.chainExplorerUrl}/tx/${wallet.txHash}`} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:text-blue-700 text-xs font-mono flex items-center gap-1" onClick={e => e.stopPropagation()}>
                          {wallet.txHash.slice(0, 10)}...<ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Add new wallet */}
                <div className="p-3 border-t bg-muted/20">
                  <Link href={`/investor/subscribe/${position.assetId}`}>
                    <Button variant="ghost" size="sm" className="w-full gap-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                      <Plus className="h-4 w-4" />
                      使用新钱包认购 {position.assetCode}
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}

          {chainData.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <Wallet className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium">暂无链上持仓</p>
              <p className="text-sm mt-1">您可以通过认购来建立持仓</p>
              <Link href={`/investor/subscribe/${position.assetId}`}>
                <Button className="mt-4 gap-2">
                  <Plus className="h-4 w-4" />
                  认购 {position.assetCode}
                </Button>
              </Link>
            </div>
          )}
        </TabsContent>

        {/* Lock Schedule */}
        <TabsContent value="locks" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">锁仓中份额</p>
                <p className="text-2xl font-bold text-amber-600">{formatNumber(position.lockedShares, 2)}</p>
                <p className="text-sm text-gray-500">{formatCurrency(position.lockedShares * position.currentValue / position.totalShares)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">已释放份额</p>
                <p className="text-2xl font-bold text-green-600">{formatNumber(availableShares, 2)}</p>
                <p className="text-sm text-gray-500">{formatCurrency(availableShares * position.currentValue / position.totalShares)}</p>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">锁仓释放时间表</CardTitle>
              <CardDescription>按钱包和链维度展示解锁计划</CardDescription>
            </CardHeader>
            <CardContent>
              {lockSchedule.length > 0 ? (
                <div className="space-y-3">
                  {lockSchedule.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        {item.released ? (
                          <CheckCircle2 className="h-5 w-5 text-green-500" />
                        ) : (
                          <Clock className="h-5 w-5 text-amber-500" />
                        )}
                        <div>
                          <p className="font-medium text-sm">{item.date}</p>
                          <p className="text-xs text-gray-500">释放 {formatNumber(item.shares, 4)} 份额</p>
                          <div className="flex items-center gap-2 mt-1">
                            <code className="text-xs font-mono text-gray-500">{item.wallet}</code>
                            <Badge variant="outline" className="text-xs">{item.chain}</Badge>
                          </div>
                        </div>
                      </div>
                      <Badge variant={item.released ? 'default' : 'outline'} className={item.released ? 'bg-green-100 text-green-700' : ''}>
                        {item.released ? '已释放' : '待释放'}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Lock className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  <p>该持仓无锁仓份额</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Dividend History */}
        <TabsContent value="dividends" className="space-y-4 mt-4">
          <Card className="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-700">累计分红收入</p>
                  <p className="text-3xl font-bold text-green-600">{formatCurrency(position.dividendsReceived)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-green-700">年化收益率</p>
                  <p className="text-2xl font-bold text-green-600">{assetMeta.apy}%</p>
                  <p className="text-xs text-green-600/70">下次分红: {assetMeta.nextDivendDate}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">历史分红记录</CardTitle>
              <CardDescription>包含每份分红金额和链上交易哈希</CardDescription>
            </CardHeader>
            <CardContent>
              {dividendHistory.length > 0 ? (
                <div className="space-y-3">
                  {dividendHistory.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <CircleDollarSign className="h-5 w-5 text-green-500" />
                        <div>
                          <p className="font-medium text-sm">{item.date}</p>
                          <p className="text-xs text-gray-500">
                            {formatNumber(item.shares, 0)} 份额 · 每份 ${item.perShare.toFixed(4)}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className="text-xs">{item.chain}</Badge>
                            <a href={`https://etherscan.io/tx/${item.txHash}`} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:text-blue-700 font-mono flex items-center gap-1">
                              {item.txHash.slice(0, 12)}...<ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-medium text-green-600">+{formatCurrency(item.amount)}</span>
                        <Badge className="bg-green-100 text-green-700">{item.status === 'paid' ? '已到账' : item.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <CircleDollarSign className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  <p>暂无分红记录</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Trade Records */}
        <TabsContent value="trades" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">交易记录</CardTitle>
              <CardDescription>所有认购、赎回、分红交易的完整记录</CardDescription>
            </CardHeader>
            <CardContent>
              {tradeRecords.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500">
                        <th className="py-3 px-2 font-medium">类型</th>
                        <th className="py-3 px-2 font-medium">日期</th>
                        <th className="py-3 px-2 font-medium">金额</th>
                        <th className="py-3 px-2 font-medium">份额</th>
                        <th className="py-3 px-2 font-medium">NAV</th>
                        <th className="py-3 px-2 font-medium">链/钱包</th>
                        <th className="py-3 px-2 font-medium">状态</th>
                        <th className="py-3 px-2 font-medium">TX</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tradeRecords.map((record) => (
                        <tr key={record.id} className="border-b hover:bg-gray-50 transition-colors">
                          <td className="py-3 px-2">
                            <Badge className={cn(
                              record.type === 'subscribe' ? 'bg-green-100 text-green-700' :
                              record.type === 'redeem' ? 'bg-orange-100 text-orange-700' :
                              'bg-blue-100 text-blue-700'
                            )}>
                              {record.type === 'subscribe' ? '认购' : record.type === 'redeem' ? '赎回' : '分红'}
                            </Badge>
                          </td>
                          <td className="py-3 px-2">{record.date}</td>
                          <td className="py-3 px-2 font-medium">
                            {record.type === 'redeem' ? '-' : '+'}{formatCurrency(record.amount)}
                          </td>
                          <td className="py-3 px-2">{record.shares > 0 ? formatNumber(record.shares, 2) : '-'}</td>
                          <td className="py-3 px-2">{record.nav > 0 ? `$${record.nav.toFixed(4)}` : '-'}</td>
                          <td className="py-3 px-2">
                            <div className="flex flex-col gap-0.5">
                              <Badge variant="outline" className="text-xs w-fit">{record.chain}</Badge>
                              <code className="text-xs text-gray-400">{record.wallet}</code>
                            </div>
                          </td>
                          <td className="py-3 px-2">
                            <Badge className={cn(
                              record.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                              record.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                              'bg-red-100 text-red-700'
                            )}>
                              {record.status === 'confirmed' ? '已完成' : record.status === 'pending' ? '处理中' : '失败'}
                            </Badge>
                          </td>
                          <td className="py-3 px-2">
                            <a href={`https://etherscan.io/tx/${record.txHash}`} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:text-blue-700 font-mono text-xs flex items-center gap-1">
                              {record.txHash.slice(0, 8)}...<ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Activity className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  <p>暂无交易记录</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* NAV Trend */}
        <TabsContent value="nav" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">NAV 历史走势</CardTitle>
              <CardDescription>资产净值变化趋势</CardDescription>
            </CardHeader>
            <CardContent>
              {navHistory.length > 0 ? (
                <div>
                  {/* Simple bar chart representation */}
                  <div className="flex items-end gap-4 h-48 mt-4">
                    {navHistory.map((point, idx) => {
                      const minNav = Math.min(...navHistory.map(p => p.nav));
                      const maxNav = Math.max(...navHistory.map(p => p.nav));
                      const range = maxNav - minNav || 1;
                      const height = ((point.nav - minNav) / range) * 80 + 20;
                      const prevNav = idx > 0 ? navHistory[idx - 1].nav : point.nav;
                      const isUp = point.nav >= prevNav;
                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center">
                          <p className={cn("text-xs font-medium mb-1", isUp ? "text-green-600" : "text-red-600")}>
                            ${point.nav.toFixed(2)}
                          </p>
                          <div
                            className={cn(
                              "w-full rounded-t-md transition-all",
                              isUp ? "bg-green-400" : "bg-red-400"
                            )}
                            style={{ height: `${height}%` }}
                          />
                          <p className="text-xs text-gray-500 mt-2">{point.date}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 p-3 bg-muted/30 rounded-lg">
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-gray-500 text-xs">最新NAV</p>
                        <p className="font-medium">${navHistory[navHistory.length - 1].nav.toFixed(4)}</p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">区间涨幅</p>
                        <p className="font-medium text-green-600">
                          +{((navHistory[navHistory.length - 1].nav - navHistory[0].nav) / navHistory[0].nav * 100).toFixed(2)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs">最高NAV</p>
                        <p className="font-medium">${Math.max(...navHistory.map(p => p.nav)).toFixed(4)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <BarChart3 className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                  <p>暂无NAV数据</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Product Info */}
        <TabsContent value="info" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">产品信息</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm text-gray-500 mb-1">产品代码</p>
                  <p className="font-medium">{position.assetCode}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">产品名称</p>
                  <p className="font-medium">{position.assetName}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">资产类型</p>
                  <Badge className={assetMeta.riskColor}>{assetMeta.assetTypeLabel}</Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">发行方</p>
                  <p className="font-medium">{assetMeta.issuer}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">风险等级</p>
                  <Badge className={assetMeta.riskColor}>{assetMeta.riskLevel}</Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">年化收益率</p>
                  <p className="font-medium text-green-600">{assetMeta.apy}%</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">锁仓期</p>
                  <p className="font-medium">{assetMeta.lockPeriod}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">基金总规模</p>
                  <p className="font-medium">{assetMeta.totalAUM}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">到期日</p>
                  <p className="font-medium">{assetMeta.maturityDate}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">下次分红日</p>
                  <p className="font-medium">{assetMeta.nextDivendDate}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">部署链</p>
                  <div className="flex items-center gap-1">
                    {chainData.map(c => (
                      <Badge key={c.chain} variant="outline" className="text-xs">{c.chain}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PortfolioSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <div>
          <div className="h-8 w-32 bg-muted animate-pulse rounded" />
          <div className="h-4 w-48 bg-muted animate-pulse rounded mt-2" />
        </div>
        <div className="h-10 w-48 bg-muted animate-pulse rounded" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[...Array(6)].map((_, i) => (
          <Card key={i} className="border-0 shadow-lg">
            <CardContent className="p-4">
              <div className="h-4 w-24 bg-muted animate-pulse rounded mb-2" />
              <div className="h-6 w-20 bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-0 shadow-lg">
        <CardContent className="p-6">
          <div className="h-64 w-full bg-muted animate-pulse rounded" />
        </CardContent>
      </Card>
    </div>
  );
}
