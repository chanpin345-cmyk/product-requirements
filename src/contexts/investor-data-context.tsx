'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useDemoMode } from './demo-mode-context';
import { useAuth } from './auth-context';
import {
  getPositions,
  getSubscriptions,
  getRedemptions,
  getDividendBatches,
  getDividendClaims,
} from '@/lib/mock-data';
import type { Position, Subscription, Redemption, DividendBatch, DividendClaim } from '@/types';

interface InvestorData {
  positions: Position[];
  subscriptions: Subscription[];
  redemptions: Redemption[];
  dividendBatches: DividendBatch[];
  dividendClaims: DividendClaim[];
  totalAssets: number;
  totalInvested: number;
  totalReturns: number;
  returnRate: number;
  isLoading: boolean;
  lastFetched: number | null;
  refresh: () => Promise<void>;
}

const InvestorDataContext = createContext<InvestorData>({
  positions: [],
  subscriptions: [],
  redemptions: [],
  dividendBatches: [],
  dividendClaims: [],
  totalAssets: 0,
  totalInvested: 0,
  totalReturns: 0,
  returnRate: 0,
  isLoading: true,
  lastFetched: null,
  refresh: async () => {},
});

export function useInvestorData() {
  return useContext(InvestorDataContext);
}

export function InvestorDataProvider({ children }: { children: React.ReactNode }) {
  const { currentRole, demoModeEnabled } = useDemoMode();
  const { user, isAuthenticated } = useAuth();
  const [positions, setPositions] = useState<Position[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [dividendBatches, setDividendBatches] = useState<DividendBatch[]>([]);
  const [dividendClaims, setDividendClaims] = useState<DividendClaim[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastFetched, setLastFetched] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const [pos, subs, reds, divs, claims] = await Promise.all([
        getPositions(),
        getSubscriptions(),
        getRedemptions(),
        getDividendBatches(),
        getDividendClaims(),
      ]);

      const isRealInvestorSession = isAuthenticated && user?.role === 'investor';
      const isSeedDemoInvestor = isRealInvestorSession && user.id.startsWith('investor_demo_');
      const shouldShowEmptyInvestorData =
        (isRealInvestorSession && !isSeedDemoInvestor) ||
        (isRealInvestorSession && user.investorType === 'retail' && user.kycStatus === 'none') ||
        (!isRealInvestorSession && demoModeEnabled && currentRole === 'investor_retail');

      if (shouldShowEmptyInvestorData) {
        setPositions([]);
        setSubscriptions([]);
        setRedemptions([]);
        setDividendBatches([]);
        setDividendClaims([]);
        setLastFetched(Date.now());
        return;
      }
      setPositions(pos);
      setSubscriptions(subs);
      setRedemptions(reds);
      setDividendBatches(divs);
      setDividendClaims(claims);
      setLastFetched(Date.now());
    } catch (e) {
      console.error('Failed to fetch investor data:', e);
    } finally {
      setIsLoading(false);
    }
  }, [currentRole, demoModeEnabled, isAuthenticated, user?.id, user?.investorType, user?.kycStatus, user?.role]);

  useEffect(() => {
    if (demoModeEnabled && currentRole?.startsWith('investor')) {
      refresh();
    } else {
      refresh();
    }
  }, [currentRole, demoModeEnabled, refresh]);

  const totalAssets = positions.reduce((sum, p) => sum + p.currentValue, 0);
  const totalInvested = positions.reduce((sum, p) => sum + p.totalCost, 0);
  const totalReturns = totalAssets - totalInvested;
  const returnRate = totalInvested > 0 ? (totalReturns / totalInvested) * 100 : 0;

  return (
    <InvestorDataContext.Provider
      value={{
        positions,
        subscriptions,
        redemptions,
        dividendBatches,
        dividendClaims,
        totalAssets,
        totalInvested,
        totalReturns,
        returnRate,
        isLoading,
        lastFetched,
        refresh,
      }}
    >
      {children}
    </InvestorDataContext.Provider>
  );
}
