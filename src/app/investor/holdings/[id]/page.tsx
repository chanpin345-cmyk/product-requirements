'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Wallet,
  TrendingUp,
  TrendingDown,
  PieChart,
  Clock,
  CheckCircle,
  Loader2,
  ChevronRight,
  BarChart3,
  DollarSign,
  Activity,
  ArrowUpRight,
  Shield,
  Calendar,
  Building2,
  Copy,
  KeyRound,
  Layers,
  Lock,
  CircleDollarSign,
  Plus,
  ExternalLink,
  Target,
  Timer,
  Globe,
  Info,
  Hash,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/mock-data';

// ─── Rich types ───
interface WalletHolding {
  address: string;
  shortAddress: string;
  chain: string;
  chainName: string;
  chainExplorerUrl: string;
  chainColor: string;
  status: 'verified' | 'pending';
  shares: number;
  lockedShares: number;
  currentValue: number;
  costBasis: number;
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  contractAddress: string;
  txHash: string;
  subscribedAt: string;
  nav: number;
  navChange24h: number;
  dividendEarned: number;
  nextUnlockDate: string;
  nextUnlockShares: number;
  apy: number;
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
  perShare: number;
  status: string;
  txHash: string;
  chain: string;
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

interface HoldingDetail {
  id: string;
  fundId: string;
  fundName: string;
  ticker: string;
  assetType: string;
  assetTypeLabel: string;
  issuer: string;
  riskLevel: string;
  riskColor: string;
  totalShares: number;
  totalValue: number;
  totalCost: number;
  totalPnL: number;
  totalPnLPercent: number;
  apy: number;
  nav: number;
  navChange24h: number;
  lockPeriod: string;
  nextDivendDate: string;
  totalAUM: string;
  maturityDate: string;
  wallets: WalletHolding[];
}

const CHAIN_COLORS: Record<string, string> = {
  Ethereum: 'bg-blue-100 text-blue-700 border-blue-200',
  Polygon: 'bg-purple-100 text-purple-700 border-purple-200',
  Arbitrum: 'bg-sky-100 text-sky-700 border-sky-200',
  Optimism: 'bg-red-100 text-red-700 border-red-200',
  Base: 'bg-indigo-100 text-indigo-700 border-indigo-200',
};

// ─── Mock data by ID (supports both old '1','2' and new 'h1'-'h5' IDs) ───
const BASE_HOLDINGS: Record<string, HoldingDetail> = {
  '1': {
    id: '1', fundId: '1', fundName: '全球美元货币市场基金', ticker: 'MMF-USD',
    assetType: 'money_market_fund', assetTypeLabel: '货币市场基金',
    issuer: 'BlackRock Asset Management', riskLevel: '低风险', riskColor: 'bg-green-100 text-green-700',
    totalShares: 7000, totalValue: 77000, totalCost: 68750, totalPnL: 8250, totalPnLPercent: 12.0,
    apy: 5.25, nav: 1.0234, navChange24h: 0.0012,
    lockPeriod: '90天', nextDivendDate: '2025-05-01', totalAUM: '$125M', maturityDate: '2027-12-31',
    wallets: [
      {
        address: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD38', shortAddress: '0x742d...f2bD',
        chain: 'ethereum', chainName: 'Ethereum', chainExplorerUrl: 'https://etherscan.io',
        chainColor: 'bg-blue-100 text-blue-700', status: 'verified',
        shares: 3500, lockedShares: 500, currentValue: 38500, costBasis: 35000,
        unrealizedPnL: 3500, unrealizedPnLPercent: 10.0,
        contractAddress: '0xa1b2c3d4e5f6789012345678901234567890abcd',
        txHash: '0xabc123...def456', subscribedAt: '2025-01-15',
        nav: 1.0234, navChange24h: 0.0012, dividendEarned: 875.0,
        nextUnlockDate: '2025-07-01', nextUnlockShares: 250, apy: 5.25,
      },
      {
        address: '0x8ba1f109551bD432803012645Ac136ddd64DBA72', shortAddress: '0x8ba1...DBA72',
        chain: 'ethereum', chainName: 'Ethereum', chainExplorerUrl: 'https://etherscan.io',
        chainColor: 'bg-blue-100 text-blue-700', status: 'verified',
        shares: 2000, lockedShares: 0, currentValue: 22000, costBasis: 19500,
        unrealizedPnL: 2500, unrealizedPnLPercent: 12.82,
        contractAddress: '0xa1b2c3d4e5f6789012345678901234567890abcd',
        txHash: '0xghi789...jkl012', subscribedAt: '2025-02-20',
        nav: 1.0234, navChange24h: 0.0012, dividendEarned: 500.0,
        nextUnlockDate: '-', nextUnlockShares: 0, apy: 5.25,
      },
      {
        address: '0x5e6F8a9B0c1D2e3F4a5B6c7D8e9F0a1B2C3d4E5f', shortAddress: '0x5e6F...4E5f',
        chain: 'polygon', chainName: 'Polygon', chainExplorerUrl: 'https://polygonscan.com',
        chainColor: 'bg-purple-100 text-purple-700', status: 'verified',
        shares: 1500, lockedShares: 300, currentValue: 16500, costBasis: 14250,
        unrealizedPnL: 2250, unrealizedPnLPercent: 15.79,
        contractAddress: '0xc3d4e5f6a7b8901234567890abcdef1234567890',
        txHash: '0xmno345...pqr678', subscribedAt: '2025-03-10',
        nav: 1.0234, navChange24h: 0.0008, dividendEarned: 375.0,
        nextUnlockDate: '2025-09-01', nextUnlockShares: 300, apy: 5.25,
      },
    ],
  },
  '2': {
    id: '2', fundId: '2', fundName: '亚太投资级债券基金', ticker: 'AP-IGBF',
    assetType: 'bond_fund', assetTypeLabel: '债券基金',
    issuer: 'Fidelity Investments', riskLevel: '中风险', riskColor: 'bg-amber-100 text-amber-700',
    totalShares: 7000, totalValue: 147000, totalCost: 124000, totalPnL: 23000, totalPnLPercent: 18.55,
    apy: 6.80, nav: 10.56, navChange24h: 0.0025,
    lockPeriod: '180天', nextDivendDate: '2025-05-01', totalAUM: '$87M', maturityDate: '2028-06-30',
    wallets: [
      {
        address: '0x9i0J1k2L3m4N5o6P7q8R9s0T1u2V3w4X5y6Z7a8B', shortAddress: '0x9i0J...7a8B',
        chain: 'ethereum', chainName: 'Ethereum', chainExplorerUrl: 'https://etherscan.io',
        chainColor: 'bg-blue-100 text-blue-700', status: 'verified',
        shares: 4000, lockedShares: 1000, currentValue: 84000, costBasis: 70000,
        unrealizedPnL: 14000, unrealizedPnLPercent: 20.0,
        contractAddress: '0xe5f6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8',
        txHash: '0xstu901...vwx234', subscribedAt: '2025-01-05',
        nav: 10.56, navChange24h: 0.0025, dividendEarned: 2100.0,
        nextUnlockDate: '2025-06-01', nextUnlockShares: 500, apy: 6.80,
      },
      {
        address: '0xAb58CDE901234567890abcdef1234567890eC9B', shortAddress: '0xAb58...eC9B',
        chain: 'arbitrum', chainName: 'Arbitrum', chainExplorerUrl: 'https://arbiscan.io',
        chainColor: 'bg-sky-100 text-sky-700', status: 'verified',
        shares: 2000, lockedShares: 500, currentValue: 42000, costBasis: 35000,
        unrealizedPnL: 7000, unrealizedPnLPercent: 20.0,
        contractAddress: '0xf6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f809',
        txHash: '0xyza567...bcd890', subscribedAt: '2025-02-10',
        nav: 10.56, navChange24h: 0.0018, dividendEarned: 1050.0,
        nextUnlockDate: '2025-08-01', nextUnlockShares: 500, apy: 6.80,
      },
      {
        address: '0x1234567890abcdef1234567890abcdef12345678', shortAddress: '0x1234...5678',
        chain: 'arbitrum', chainName: 'Arbitrum', chainExplorerUrl: 'https://arbiscan.io',
        chainColor: 'bg-sky-100 text-sky-700', status: 'verified',
        shares: 1000, lockedShares: 0, currentValue: 21000, costBasis: 19000,
        unrealizedPnL: 2000, unrealizedPnLPercent: 10.53,
        contractAddress: '0xf6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f809',
        txHash: '0xdef123...ghi456', subscribedAt: '2025-03-05',
        nav: 10.56, navChange24h: 0.0018, dividendEarned: 525.0,
        nextUnlockDate: '-', nextUnlockShares: 0, apy: 6.80,
      },
    ],
  },
  '3': {
    id: '3', fundId: '3', fundName: '标普500指数ETF', ticker: 'SP500-ETF',
    assetType: 'equity_fund', assetTypeLabel: '股票基金',
    issuer: 'Vanguard Group', riskLevel: '高风险', riskColor: 'bg-red-100 text-red-700',
    totalShares: 200, totalValue: 9156, totalCost: 8000, totalPnL: 1156, totalPnLPercent: 14.45,
    apy: 12.50, nav: 45.78, navChange24h: 0.35,
    lockPeriod: '365天', nextDivendDate: '2025-06-15', totalAUM: '$312M', maturityDate: '2030-12-31',
    wallets: [
      {
        address: '0xCd9012345678abcdef1234567890abcdef12345678', shortAddress: '0xCd90...5678',
        chain: 'ethereum', chainName: 'Ethereum', chainExplorerUrl: 'https://etherscan.io',
        chainColor: 'bg-blue-100 text-blue-700', status: 'verified',
        shares: 120, lockedShares: 30, currentValue: 5494, costBasis: 4800,
        unrealizedPnL: 694, unrealizedPnLPercent: 14.46,
        contractAddress: '0xe5f6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8',
        txHash: '0xsub201...abc', subscribedAt: '2025-01-05',
        nav: 45.78, navChange24h: 0.35, dividendEarned: 275.0,
        nextUnlockDate: '2025-07-15', nextUnlockShares: 30, apy: 12.50,
      },
      {
        address: '0xDe0123456789abcdef1234567890abcdef12345679', shortAddress: '0xDe01...5679',
        chain: 'ethereum', chainName: 'Ethereum', chainExplorerUrl: 'https://etherscan.io',
        chainColor: 'bg-blue-100 text-blue-700', status: 'verified',
        shares: 80, lockedShares: 0, currentValue: 3662, costBasis: 3200,
        unrealizedPnL: 462, unrealizedPnLPercent: 14.44,
        contractAddress: '0xe5f6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8',
        txHash: '0xsub202...def', subscribedAt: '2025-02-28',
        nav: 45.78, navChange24h: 0.35, dividendEarned: 183.0,
        nextUnlockDate: '-', nextUnlockShares: 0, apy: 12.50,
      },
    ],
  },
  '4': {
    id: '4', fundId: '4', fundName: '绿色能源基础设施基金', ticker: 'GEIF',
    assetType: 'infrastructure', assetTypeLabel: '基础设施基金',
    issuer: 'Brookfield Asset Management', riskLevel: '中风险', riskColor: 'bg-amber-100 text-amber-700',
    totalShares: 50, totalValue: 5000, totalCost: 4575, totalPnL: 425, totalPnLPercent: 9.29,
    apy: 8.50, nav: 100.00, navChange24h: 0.15,
    lockPeriod: '270天', nextDivendDate: '2025-06-01', totalAUM: '$56M', maturityDate: '2029-06-30',
    wallets: [
      {
        address: '0xEf1234567890abcdef1234567890abcdef1234567a', shortAddress: '0xEf12...567a',
        chain: 'arbitrum', chainName: 'Arbitrum', chainExplorerUrl: 'https://arbiscan.io',
        chainColor: 'bg-sky-100 text-sky-700', status: 'verified',
        shares: 50, lockedShares: 10, currentValue: 5000, costBasis: 4575,
        unrealizedPnL: 425, unrealizedPnLPercent: 9.29,
        contractAddress: '0xf6a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f809',
        txHash: '0xsub301...ghi', subscribedAt: '2025-01-25',
        nav: 100.00, navChange24h: 0.15, dividendEarned: 213.0,
        nextUnlockDate: '2025-10-01', nextUnlockShares: 10, apy: 8.50,
      },
    ],
  },
  '5': {
    id: '5', fundId: '5', fundName: '科技创新股权基金', ticker: 'TIEF',
    assetType: 'equity_fund', assetTypeLabel: '股权基金',
    issuer: 'Sequoia Capital', riskLevel: '高风险', riskColor: 'bg-red-100 text-red-700',
    totalShares: 1000, totalValue: 25300, totalCost: 21500, totalPnL: 3800, totalPnLPercent: 17.67,
    apy: 18.20, nav: 25.30, navChange24h: 0.42,
    lockPeriod: '730天', nextDivendDate: '2025-05-01', totalAUM: '$45M', maturityDate: '2031-12-31',
    wallets: [
      {
        address: '0xFa2345678901abcdef1234567890abcdef1234567b', shortAddress: '0xFa23...567b',
        chain: 'ethereum', chainName: 'Ethereum', chainExplorerUrl: 'https://etherscan.io',
        chainColor: 'bg-blue-100 text-blue-700', status: 'verified',
        shares: 400, lockedShares: 80, currentValue: 10120, costBasis: 8800,
        unrealizedPnL: 1320, unrealizedPnLPercent: 15.0,
        contractAddress: '0x07a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f80a',
        txHash: '0xsub401...jkl', subscribedAt: '2025-01-10',
        nav: 25.30, navChange24h: 0.42, dividendEarned: 680.0,
        nextUnlockDate: '2025-08-01', nextUnlockShares: 80, apy: 18.20,
      },
      {
        address: '0x0b3456789012abcdef1234567890abcdef1234567c', shortAddress: '0x0b34...567c',
        chain: 'ethereum', chainName: 'Ethereum', chainExplorerUrl: 'https://etherscan.io',
        chainColor: 'bg-blue-100 text-blue-700', status: 'verified',
        shares: 200, lockedShares: 0, currentValue: 5060, costBasis: 4100,
        unrealizedPnL: 960, unrealizedPnLPercent: 23.41,
        contractAddress: '0x07a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f80a',
        txHash: '0xsub402...mno', subscribedAt: '2025-03-15',
        nav: 25.30, navChange24h: 0.42, dividendEarned: 340.0,
        nextUnlockDate: '-', nextUnlockShares: 0, apy: 18.20,
      },
      {
        address: '0x1c4567890123abcdef1234567890abcdef1234567d', shortAddress: '0x1c45...567d',
        chain: 'optimism', chainName: 'Optimism', chainExplorerUrl: 'https://optimistic.etherscan.io',
        chainColor: 'bg-red-100 text-red-700', status: 'verified',
        shares: 400, lockedShares: 100, currentValue: 10120, costBasis: 8600,
        unrealizedPnL: 1520, unrealizedPnLPercent: 17.67,
        contractAddress: '0x18b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f80b1',
        txHash: '0xsub403...pqr', subscribedAt: '2025-02-05',
        nav: 25.30, navChange24h: 0.38, dividendEarned: 680.0,
        nextUnlockDate: '2025-09-01', nextUnlockShares: 100, apy: 18.20,
      },
    ],
  },
};

// Alias: h1→'1', h2→'2', etc. so both ID schemes work
const MOCK_HOLDINGS: Record<string, HoldingDetail> = { ...BASE_HOLDINGS };
Object.entries(BASE_HOLDINGS).forEach(([key, val]) => {
  MOCK_HOLDINGS[`h${key}`] = { ...val, id: `h${key}` };
});

const _BASE_LOCK: Record<string, LockScheduleItem[]> = {
  '1': [
    { date: '2025-04-01', shares: 200, released: true, wallet: '0x742d...f2bD', chain: 'Ethereum' },
    { date: '2025-05-01', shares: 300, released: true, wallet: '0x742d...f2bD', chain: 'Ethereum' },
    { date: '2025-07-01', shares: 250, released: false, wallet: '0x742d...f2bD', chain: 'Ethereum' },
    { date: '2025-09-01', shares: 300, released: false, wallet: '0x5e6F...4E5f', chain: 'Polygon' },
    { date: '2025-10-01', shares: 250, released: false, wallet: '0x742d...f2bD', chain: 'Ethereum' },
  ],
  '2': [
    { date: '2025-04-01', shares: 500, released: true, wallet: '0x9i0J...7a8B', chain: 'Ethereum' },
    { date: '2025-06-01', shares: 500, released: false, wallet: '0x9i0J...7a8B', chain: 'Ethereum' },
    { date: '2025-08-01', shares: 500, released: false, wallet: '0xAb58...eC9B', chain: 'Arbitrum' },
  ],
  '3': [
    { date: '2025-05-15', shares: 30, released: false, wallet: '0xCd90...5678', chain: 'Ethereum' },
    { date: '2025-07-15', shares: 30, released: false, wallet: '0xCd90...5678', chain: 'Ethereum' },
  ],
  '4': [
    { date: '2025-07-01', shares: 10, released: false, wallet: '0xEf12...567a', chain: 'Arbitrum' },
    { date: '2025-10-01', shares: 10, released: false, wallet: '0xEf12...567a', chain: 'Arbitrum' },
  ],
  '5': [
    { date: '2025-06-01', shares: 80, released: false, wallet: '0xFa23...567b', chain: 'Ethereum' },
    { date: '2025-08-01', shares: 80, released: false, wallet: '0xFa23...567b', chain: 'Ethereum' },
    { date: '2025-09-01', shares: 100, released: false, wallet: '0x1c45...567d', chain: 'Optimism' },
  ],
};

const _BASE_DIV: Record<string, DividendRecord[]> = {
  '1': [
    { date: '2025-03-01', amount: 437.50, perShare: 0.0625, status: 'paid', txHash: '0xdiv001...abc', chain: 'Ethereum' },
    { date: '2025-02-01', amount: 425.00, perShare: 0.0654, status: 'paid', txHash: '0xdiv002...def', chain: 'Ethereum' },
    { date: '2025-01-01', amount: 375.00, perShare: 0.0682, status: 'paid', txHash: '0xdiv003...ghi', chain: 'Ethereum' },
  ],
  '2': [
    { date: '2025-03-01', amount: 735.00, perShare: 0.105, status: 'paid', txHash: '0xdiv101...mno', chain: 'Ethereum' },
    { date: '2025-02-01', amount: 700.00, perShare: 0.1077, status: 'paid', txHash: '0xdiv102...pqr', chain: 'Arbitrum' },
    { date: '2025-01-01', amount: 630.00, perShare: 0.105, status: 'paid', txHash: '0xdiv103...stu', chain: 'Ethereum' },
  ],
  '3': [
    { date: '2025-03-15', amount: 275.00, perShare: 1.375, status: 'paid', txHash: '0xdiv201...aaa', chain: 'Ethereum' },
    { date: '2025-02-15', amount: 260.00, perShare: 1.30, status: 'paid', txHash: '0xdiv202...bbb', chain: 'Ethereum' },
    { date: '2025-01-15', amount: 240.00, perShare: 1.20, status: 'paid', txHash: '0xdiv203...ccc', chain: 'Ethereum' },
  ],
  '4': [
    { date: '2025-03-01', amount: 106.50, perShare: 2.13, status: 'paid', txHash: '0xdiv301...ddd', chain: 'Arbitrum' },
    { date: '2025-02-01', amount: 106.50, perShare: 2.13, status: 'paid', txHash: '0xdiv302...eee', chain: 'Arbitrum' },
  ],
  '5': [
    { date: '2025-03-01', amount: 510.00, perShare: 0.51, status: 'paid', txHash: '0xdiv401...fff', chain: 'Ethereum' },
    { date: '2025-02-01', amount: 490.00, perShare: 0.49, status: 'paid', txHash: '0xdiv402...ggg', chain: 'Ethereum' },
    { date: '2025-01-01', amount: 460.00, perShare: 0.46, status: 'paid', txHash: '0xdiv403...hhh', chain: 'Optimism' },
  ],
};

const _BASE_TRADES: Record<string, TradeRecord[]> = {
  '1': [
    { id: 't1', type: 'subscribe', date: '2025-01-15', amount: 35000, shares: 3333.33, nav: 10.50, status: 'confirmed', chain: 'Ethereum', wallet: '0x742d...f2bD', txHash: '0xsub001...abc' },
    { id: 't2', type: 'subscribe', date: '2025-02-20', amount: 20000, shares: 1886.79, nav: 10.60, status: 'confirmed', chain: 'Ethereum', wallet: '0x8ba1...DBA72', txHash: '0xsub002...def' },
    { id: 't3', type: 'dividend', date: '2025-03-01', amount: 437.50, shares: 0, nav: 0, status: 'confirmed', chain: 'Ethereum', wallet: '-', txHash: '0xdiv001...abc' },
    { id: 't4', type: 'subscribe', date: '2025-03-10', amount: 15000, shares: 1369.86, nav: 10.95, status: 'confirmed', chain: 'Polygon', wallet: '0x5e6F...4E5f', txHash: '0xsub003...ghi' },
    { id: 't5', type: 'redeem', date: '2025-03-20', amount: 5000, shares: 454.55, nav: 11.00, status: 'pending', chain: 'Ethereum', wallet: '0x742d...f2bD', txHash: '0xred001...jkl' },
  ],
  '2': [
    { id: 't7', type: 'subscribe', date: '2025-01-05', amount: 70000, shares: 3589.74, nav: 19.50, status: 'confirmed', chain: 'Ethereum', wallet: '0x9i0J...7a8B', txHash: '0xsub101...pqr' },
    { id: 't8', type: 'subscribe', date: '2025-02-10', amount: 35000, shares: 1699.12, nav: 20.60, status: 'confirmed', chain: 'Arbitrum', wallet: '0xAb58...eC9B', txHash: '0xsub102...stu' },
    { id: 't9', type: 'dividend', date: '2025-03-01', amount: 735.00, shares: 0, nav: 0, status: 'confirmed', chain: 'Ethereum', wallet: '-', txHash: '0xdiv101...mno' },
    { id: 't10', type: 'subscribe', date: '2025-03-05', amount: 19000, shares: 917.43, nav: 20.70, status: 'confirmed', chain: 'Arbitrum', wallet: '0x1234...5678', txHash: '0xsub103...vwx' },
  ],
  '3': [
    { id: 't11', type: 'subscribe', date: '2025-01-05', amount: 4800, shares: 104.35, nav: 46.02, status: 'confirmed', chain: 'Ethereum', wallet: '0xCd90...5678', txHash: '0xsub201...yza' },
    { id: 't12', type: 'subscribe', date: '2025-02-28', amount: 3200, shares: 70.27, nav: 45.53, status: 'confirmed', chain: 'Ethereum', wallet: '0xDe01...5679', txHash: '0xsub202...bcd' },
    { id: 't13', type: 'dividend', date: '2025-03-15', amount: 275.00, shares: 0, nav: 0, status: 'confirmed', chain: 'Ethereum', wallet: '-', txHash: '0xdiv201...aaa' },
  ],
  '4': [
    { id: 't14', type: 'subscribe', date: '2025-01-25', amount: 4575, shares: 45.75, nav: 100.00, status: 'confirmed', chain: 'Arbitrum', wallet: '0xEf12...567a', txHash: '0xsub301...efg' },
    { id: 't15', type: 'dividend', date: '2025-03-01', amount: 106.50, shares: 0, nav: 0, status: 'confirmed', chain: 'Arbitrum', wallet: '-', txHash: '0xdiv301...ddd' },
  ],
  '5': [
    { id: 't16', type: 'subscribe', date: '2025-01-10', amount: 8800, shares: 347.83, nav: 25.30, status: 'confirmed', chain: 'Ethereum', wallet: '0xFa23...567b', txHash: '0xsub401...hij' },
    { id: 't17', type: 'subscribe', date: '2025-02-05', amount: 8600, shares: 339.92, nav: 25.30, status: 'confirmed', chain: 'Optimism', wallet: '0x1c45...567d', txHash: '0xsub403...lmn' },
    { id: 't18', type: 'subscribe', date: '2025-03-15', amount: 4100, shares: 162.06, nav: 25.30, status: 'confirmed', chain: 'Ethereum', wallet: '0x0b34...567c', txHash: '0xsub402...klm' },
    { id: 't19', type: 'dividend', date: '2025-03-01', amount: 510.00, shares: 0, nav: 0, status: 'confirmed', chain: 'Ethereum', wallet: '-', txHash: '0xdiv401...fff' },
  ],
};

// Alias helper: base IDs '1'→'5' also accessible as 'h1'→'h5'
function aliasMap<T>(base: Record<string, T[]>): Record<string, T[]> {
  const result: Record<string, T[]> = { ...base };
  Object.entries(base).forEach(([k, v]) => { result[`h${k}`] = v; });
  return result;
}

const MOCK_LOCK_SCHEDULES = aliasMap(_BASE_LOCK);
const MOCK_DIVIDEND_HISTORY = aliasMap(_BASE_DIV);
const MOCK_TRADE_RECORDS = aliasMap(_BASE_TRADES);

// NAV history mock data
interface NavPoint { date: string; nav: number; change: number; }
const _BASE_NAV: Record<string, NavPoint[]> = {
  '1': [
    { date: '2025-01', nav: 1.0150, change: 0.0050 }, { date: '2025-02', nav: 1.0192, change: 0.0042 },
    { date: '2025-03', nav: 1.0210, change: 0.0018 }, { date: '2024-12', nav: 1.0100, change: 0.0030 },
    { date: '2024-11', nav: 1.0070, change: 0.0020 }, { date: '2024-10', nav: 1.0050, change: 0.0015 },
  ],
  '2': [
    { date: '2025-01', nav: 10.25, change: 0.15 }, { date: '2025-02', nav: 10.38, change: 0.13 },
    { date: '2025-03', nav: 10.56, change: 0.18 }, { date: '2024-12', nav: 10.10, change: 0.10 },
    { date: '2024-11', nav: 9.95, change: 0.08 }, { date: '2024-10', nav: 9.80, change: 0.12 },
  ],
  '3': [
    { date: '2025-01', nav: 44.50, change: 1.20 }, { date: '2025-02', nav: 45.10, change: 0.60 },
    { date: '2025-03', nav: 45.78, change: 0.68 }, { date: '2024-12', nav: 43.30, change: -0.50 },
    { date: '2024-11', nav: 43.80, change: 0.80 }, { date: '2024-10', nav: 43.00, change: 1.10 },
  ],
  '4': [
    { date: '2025-01', nav: 99.50, change: -0.50 }, { date: '2025-02', nav: 99.80, change: 0.30 },
    { date: '2025-03', nav: 100.00, change: 0.20 }, { date: '2024-12', nav: 100.00, change: 0.00 },
    { date: '2024-11', nav: 100.50, change: 0.50 }, { date: '2024-10', nav: 100.00, change: 0.00 },
  ],
  '5': [
    { date: '2025-01', nav: 23.80, change: 1.20 }, { date: '2025-02', nav: 24.50, change: 0.70 },
    { date: '2025-03', nav: 25.30, change: 0.80 }, { date: '2024-12', nav: 22.60, change: -0.40 },
    { date: '2024-11', nav: 23.00, change: 0.90 }, { date: '2024-10', nav: 22.10, change: 0.60 },
  ],
};
const MOCK_NAV_HISTORY = aliasMap(_BASE_NAV);

export default function HoldingDetailPage() {
  const params = useParams();
  const [loading, setLoading] = useState(true);
  const [holding, setHolding] = useState<HoldingDetail | null>(null);
  const [activeTab, setActiveTab] = useState('wallets');

  useEffect(() => {
    const timer = setTimeout(() => {
      const id = params.id as string;
      setHolding(MOCK_HOLDINGS[id] || MOCK_HOLDINGS['1']);
      setLoading(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [params.id]);

  if (loading || !holding) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-6">
            <div className="h-8 w-48 bg-gray-200 rounded"></div>
            <div className="h-64 bg-gray-200 rounded-2xl"></div>
          </div>
        </div>
      </div>
    );
  }

  const baseId = holding.id.replace(/^h/, '');
  const lockSchedule = MOCK_LOCK_SCHEDULES[baseId] || [];
  const dividendHistory = MOCK_DIVIDEND_HISTORY[baseId] || [];
  const tradeRecords = MOCK_TRADE_RECORDS[baseId] || [];
  const navHistory = MOCK_NAV_HISTORY[baseId] || [];
  const lockedShares = holding.wallets.reduce((sum, w) => sum + w.lockedShares, 0);
  const availableShares = holding.totalShares - lockedShares;
  const lockProgress = holding.totalShares > 0 ? (availableShares / holding.totalShares) * 100 : 100;
  const totalDividends = holding.wallets.reduce((sum, w) => sum + w.dividendEarned, 0);
  const uniqueChains = [...new Set(holding.wallets.map(w => w.chainName))];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/investor/portfolio">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">{holding.fundName}</h1>
              <Badge variant="outline" className="font-mono">{holding.ticker}</Badge>
              <Badge className={holding.riskColor}>{holding.riskLevel}</Badge>
              <Badge className="bg-blue-50 text-blue-700" variant="outline">{holding.assetTypeLabel}</Badge>
            </div>
            <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <Building2 className="h-3 w-3" />
                {holding.issuer}
              </span>
              <span className="flex items-center gap-1">
                <Layers className="h-3 w-3" />
                {uniqueChains.length} 条链 / {holding.wallets.length} 个钱包
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <Button className="gap-2" asChild>
            <Link href={`/investor/subscribe/${holding.fundId}`}>
              <Plus className="h-4 w-4" /> 认购
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary Cards - 8 metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-slate-900 to-slate-800 text-white border-0 shadow-xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-400 text-sm">当前市值</span>
              <DollarSign className="h-4 w-4 text-slate-500" />
            </div>
            <div className="text-2xl font-bold">{formatCurrency(holding.totalValue)}</div>
            <div className="mt-1 flex items-center text-sm">
              {holding.totalPnL >= 0 ? (
                <TrendingUp className="h-4 w-4 text-emerald-400 mr-1" />
              ) : (
                <TrendingDown className="h-4 w-4 text-red-400 mr-1" />
              )}
              <span className={holding.totalPnL >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                {holding.totalPnL >= 0 ? '+' : ''}{formatCurrency(holding.totalPnL)} ({formatPercent(holding.totalPnLPercent)})
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-500 text-sm">持有份额</span>
              <PieChart className="h-4 w-4 text-gray-400" />
            </div>
            <div className="text-2xl font-bold">{formatNumber(holding.totalShares, 0)}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-green-600">{formatNumber(availableShares, 0)} 可用</span>
              <span className="text-xs text-amber-600">{formatNumber(lockedShares, 0)} 锁仓</span>
            </div>
            <Progress value={lockProgress} className="h-1.5 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-500 text-sm">NAV (净值)</span>
              <Activity className="h-4 w-4 text-gray-400" />
            </div>
            <div className="text-2xl font-bold">${holding.nav.toFixed(4)}</div>
            <div className={cn("mt-1 flex items-center text-sm", holding.navChange24h >= 0 ? 'text-green-600' : 'text-red-600')}>
              {holding.navChange24h >= 0 ? <TrendingUp className="h-4 w-4 mr-1" /> : <TrendingDown className="h-4 w-4 mr-1" />}
              {holding.navChange24h >= 0 ? '+' : ''}{holding.navChange24h.toFixed(4)} (24h)
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-green-700 text-sm">年化收益率</span>
              <BarChart3 className="h-4 w-4 text-green-600" />
            </div>
            <div className="text-2xl font-bold text-green-600">{holding.apy}%</div>
            <div className="text-xs text-green-600/70 mt-1">
              累计分红 {formatCurrency(totalDividends)} · 下次 {holding.nextDivendDate}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Extra Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm"><Target className="h-3.5 w-3.5" />资产类型</div>
            <p className="text-lg font-bold mt-1">{holding.assetTypeLabel}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm"><Timer className="h-3.5 w-3.5" />锁仓期</div>
            <p className="text-lg font-bold mt-1">{holding.lockPeriod}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm"><Globe className="h-3.5 w-3.5" />基金总规模</div>
            <p className="text-lg font-bold mt-1">{holding.totalAUM}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-gray-500 text-sm"><Calendar className="h-3.5 w-3.5" />到期日</div>
            <p className="text-lg font-bold mt-1">{holding.maturityDate}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="wallets" className="gap-1"><Layers className="h-3.5 w-3.5" /> 多链钱包</TabsTrigger>
          <TabsTrigger value="locks" className="gap-1"><Lock className="h-3.5 w-3.5" /> 锁仓释放</TabsTrigger>
          <TabsTrigger value="dividends" className="gap-1"><CircleDollarSign className="h-3.5 w-3.5" /> 分红记录</TabsTrigger>
          <TabsTrigger value="trades" className="gap-1"><Activity className="h-3.5 w-3.5" /> 交易记录</TabsTrigger>
          <TabsTrigger value="nav" className="gap-1"><TrendingUp className="h-3.5 w-3.5" /> NAV走势</TabsTrigger>
          <TabsTrigger value="info" className="gap-1"><Info className="h-3.5 w-3.5" /> 产品信息</TabsTrigger>
        </TabsList>

        {/* Wallets by Chain */}
        <TabsContent value="wallets" className="space-y-4 mt-4">
          {uniqueChains.map(chainName => {
            const chainWallets = holding.wallets.filter(w => w.chainName === chainName);
            const chainTotalValue = chainWallets.reduce((s, w) => s + w.currentValue, 0);
            const chainTotalPnL = chainWallets.reduce((s, w) => s + w.unrealizedPnL, 0);
            const chainColor = CHAIN_COLORS[chainName] || 'bg-gray-100 text-gray-700';
            return (
              <Card key={chainName} className="overflow-hidden">
                <CardHeader className="pb-3 bg-muted/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-base">{chainName}</CardTitle>
                      <Badge className={cn('text-xs', chainColor)} variant="outline">{chainWallets.length} 个钱包</Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <p className="text-xs text-gray-500">总市值</p>
                        <p className="font-medium">{formatCurrency(chainTotalValue)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-gray-500">链上盈亏</p>
                        <p className="font-medium text-green-600">+{formatCurrency(chainTotalPnL)}</p>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  {chainWallets.map((wallet, idx) => (
                    <div key={wallet.address} className={cn('p-4', idx > 0 && 'border-t')}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <Wallet className="h-4 w-4 text-gray-400" />
                          <code className="text-sm font-mono bg-muted px-2 py-0.5 rounded">{wallet.shortAddress}</code>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard?.writeText(wallet.address)}>
                            <Copy className="h-3 w-3" />
                          </Button>
                          <Badge className={wallet.status === 'verified' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
                            {wallet.status === 'verified' ? '已验证' : '审核中'}
                          </Badge>
                          <a href={`${wallet.chainExplorerUrl}/address/${wallet.address}`} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3 w-3 text-gray-400 hover:text-blue-500" />
                          </a>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link href={`/investor/subscribe/${holding.fundId}`}>
                            <Button size="sm" variant="outline" className="h-7 text-xs gap-1">认购</Button>
                          </Link>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500 text-xs">持有份额</p>
                          <p className="font-medium">{formatNumber(wallet.shares, 2)}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-xs">锁仓份额</p>
                          <p className="font-medium text-amber-600">{wallet.lockedShares > 0 ? formatNumber(wallet.lockedShares, 2) : '-'}</p>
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
                          <a href={`${wallet.chainExplorerUrl}/address/${wallet.contractAddress}`} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:text-blue-700 flex items-center gap-1" onClick={e => e.stopPropagation()}>
                            <code className="text-xs font-mono">{wallet.contractAddress.slice(0, 10)}...</code>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 text-sm mt-2 pt-2 border-t border-gray-50">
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
                            {wallet.txHash.slice(0, 10)}...<ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                  {/* Add new wallet */}
                  <div className="p-3 border-t bg-muted/20">
                    <Link href={`/investor/subscribe/${holding.fundId}`}>
                      <Button variant="ghost" size="sm" className="w-full gap-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                        <Plus className="h-4 w-4" />
                        使用新钱包认购 {holding.ticker}
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        {/* Lock Schedule */}
        <TabsContent value="locks" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">锁仓中</p>
                <p className="text-2xl font-bold text-amber-600">{formatNumber(lockedShares, 0)}</p>
                <p className="text-sm text-gray-500">市值 {formatCurrency(lockedShares * holding.nav)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">已释放</p>
                <p className="text-2xl font-bold text-green-600">{formatNumber(availableShares, 0)}</p>
                <p className="text-sm text-gray-500">市值 {formatCurrency(availableShares * holding.nav)}</p>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">锁仓释放时间表</CardTitle>
              <CardDescription>按钱包和链维度展示</CardDescription>
            </CardHeader>
            <CardContent>
              {lockSchedule.length > 0 ? (
                <div className="space-y-3">
                  {lockSchedule.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        {item.released ? <CheckCircle className="h-5 w-5 text-green-500" /> : <Clock className="h-5 w-5 text-amber-500" />}
                        <div>
                          <p className="font-medium text-sm">{item.date} · 释放 {formatNumber(item.shares, 0)} 份额</p>
                          <div className="flex items-center gap-2 mt-1">
                            <code className="text-xs text-gray-500">{item.wallet}</code>
                            <Badge variant="outline" className="text-xs">{item.chain}</Badge>
                          </div>
                        </div>
                      </div>
                      <Badge className={item.released ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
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
                  <p className="text-sm text-green-700">累计分红</p>
                  <p className="text-3xl font-bold text-green-600">{formatCurrency(totalDividends)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-green-700">APY</p>
                  <p className="text-2xl font-bold text-green-600">{holding.apy}%</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">分红历史</CardTitle>
            </CardHeader>
            <CardContent>
              {dividendHistory.length > 0 ? (
                <div className="space-y-3">
                  {dividendHistory.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <CircleDollarSign className="h-5 w-5 text-green-500" />
                        <div>
                          <p className="font-medium text-sm">{item.date}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="outline" className="text-xs">{item.chain}</Badge>
                            <span className="text-xs text-gray-500">每份 ${item.perShare.toFixed(4)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-medium text-green-600">+{formatCurrency(item.amount)}</span>
                        <Badge className="bg-green-100 text-green-700">已到账</Badge>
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
                        <tr key={record.id} className="border-b hover:bg-gray-50">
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
                          <td className="py-3 px-2 font-medium">{record.type === 'redeem' ? '-' : '+'}{formatCurrency(record.amount)}</td>
                          <td className="py-3 px-2">{record.shares > 0 ? formatNumber(record.shares, 2) : '-'}</td>
                          <td className="py-3 px-2">{record.nav > 0 ? `$${record.nav.toFixed(4)}` : '-'}</td>
                          <td className="py-3 px-2">
                            <Badge variant="outline" className="text-xs">{record.chain}</Badge>
                            <br /><code className="text-xs text-gray-400">{record.wallet}</code>
                          </td>
                          <td className="py-3 px-2">
                            <Badge className={record.status === 'confirmed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
                              {record.status === 'confirmed' ? '已完成' : '处理中'}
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
                <div className="text-center py-8 text-gray-500">暂无交易记录</div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* NAV History */}
        <TabsContent value="nav" className="space-y-4 mt-4">
          <div className="grid grid-cols-3 gap-4">
            <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-200">
              <CardContent className="p-4">
                <p className="text-sm text-blue-700">最新NAV</p>
                <p className="text-2xl font-bold text-blue-600">${holding.nav.toFixed(4)}</p>
                <p className="text-sm text-blue-500">24h {holding.navChange24h >= 0 ? '+' : ''}{holding.navChange24h}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">区间涨幅</p>
                <p className={`text-2xl font-bold ${navHistory.length >= 2 ? (navHistory[0].nav > navHistory[navHistory.length - 1].nav ? 'text-green-600' : 'text-red-600') : 'text-gray-600'}`}>
                  {navHistory.length >= 2
                    ? formatPercent(((navHistory[0].nav - navHistory[navHistory.length - 1].nav) / navHistory[navHistory.length - 1].nav) * 100)
                    : '-'}
                </p>
                <p className="text-sm text-gray-500">近{navHistory.length}个月</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">年化收益率</p>
                <p className="text-2xl font-bold text-green-600">{holding.apy}%</p>
                <p className="text-sm text-gray-500">APY</p>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">NAV 历史走势</CardTitle>
              <CardDescription>最近{navHistory.length}个月净值变化</CardDescription>
            </CardHeader>
            <CardContent>
              {navHistory.length > 0 ? (
                <div className="space-y-2">
                  {/* Bar chart visualization */}
                  <div className="flex items-end gap-2 h-48 px-2">
                    {[...navHistory].reverse().map((item, idx) => {
                      const maxNav = Math.max(...navHistory.map(n => n.nav));
                      const minNav = Math.min(...navHistory.map(n => n.nav));
                      const range = maxNav - minNav || 1;
                      const height = ((item.nav - minNav) / range) * 80 + 20;
                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full">
                          <div className="text-xs font-medium mb-1">${item.nav.toFixed(4)}</div>
                          <div
                            className={`w-full rounded-t ${item.change >= 0 ? 'bg-green-400' : 'bg-red-400'} transition-all`}
                            style={{ height: `${height}%` }}
                          />
                          <div className="text-xs text-gray-500 mt-1">{item.date}</div>
                        </div>
                      );
                    })}
                  </div>
                  {/* Data table */}
                  <div className="mt-4 border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-muted text-left text-gray-500">
                          <th className="py-2 px-3 font-medium">日期</th>
                          <th className="py-2 px-3 font-medium">NAV</th>
                          <th className="py-2 px-3 font-medium">涨跌</th>
                          <th className="py-2 px-3 font-medium">涨跌幅</th>
                        </tr>
                      </thead>
                      <tbody>
                        {navHistory.map((item, idx) => {
                          const prevNav = idx < navHistory.length - 1 ? navHistory[idx + 1].nav : item.nav - item.change;
                          const changePct = prevNav > 0 ? ((item.nav - prevNav) / prevNav) * 100 : 0;
                          return (
                            <tr key={idx} className="border-t hover:bg-muted/50">
                              <td className="py-2 px-3">{item.date}</td>
                              <td className="py-2 px-3 font-medium">${item.nav.toFixed(4)}</td>
                              <td className={`py-2 px-3 ${item.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {item.change >= 0 ? '+' : ''}{item.change.toFixed(4)}
                              </td>
                              <td className={`py-2 px-3 ${changePct >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {changePct >= 0 ? '+' : ''}{formatPercent(changePct)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <TrendingUp className="h-8 w-8 mx-auto mb-2 text-gray-300" />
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
              <CardTitle className="text-base">产品详情</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                <div><p className="text-sm text-gray-500 mb-1">产品代码</p><p className="font-medium">{holding.ticker}</p></div>
                <div><p className="text-sm text-gray-500 mb-1">产品名称</p><p className="font-medium">{holding.fundName}</p></div>
                <div><p className="text-sm text-gray-500 mb-1">资产类型</p><Badge className={holding.riskColor}>{holding.assetTypeLabel}</Badge></div>
                <div><p className="text-sm text-gray-500 mb-1">发行方</p><p className="font-medium">{holding.issuer}</p></div>
                <div><p className="text-sm text-gray-500 mb-1">风险等级</p><Badge className={holding.riskColor}>{holding.riskLevel}</Badge></div>
                <div><p className="text-sm text-gray-500 mb-1">年化收益率</p><p className="font-medium text-green-600">{holding.apy}%</p></div>
                <div><p className="text-sm text-gray-500 mb-1">锁仓期</p><p className="font-medium">{holding.lockPeriod}</p></div>
                <div><p className="text-sm text-gray-500 mb-1">基金总规模</p><p className="font-medium">{holding.totalAUM}</p></div>
                <div><p className="text-sm text-gray-500 mb-1">到期日</p><p className="font-medium">{holding.maturityDate}</p></div>
                <div><p className="text-sm text-gray-500 mb-1">下次分红日</p><p className="font-medium">{holding.nextDivendDate}</p></div>
                <div><p className="text-sm text-gray-500 mb-1">部署链</p>
                  <div className="flex items-center gap-1">
                    {uniqueChains.map(c => <Badge key={c} variant="outline" className="text-xs">{c}</Badge>)}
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
