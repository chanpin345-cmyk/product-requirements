'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataPagination } from '@/components/common/data-pagination';
import { Activity, ArrowUpRight, ArrowDownRight, Clock, AlertTriangle, CheckCircle, Link2, BarChart3, Cpu, Database, Wifi } from 'lucide-react';

const CHAIN_MONITORS = [
  { chain: 'Ethereum', chainId: 1, contracts: 5, totalTx: 12450, pendingTx: 12, avgGas: '23 Gwei', blockHeight: 19234567, status: 'healthy' as const },
  { chain: 'Polygon', chainId: 137, contracts: 3, totalTx: 8900, pendingTx: 5, avgGas: '45 Gwei', blockHeight: 50123456, status: 'healthy' as const },
  { chain: 'Arbitrum', chainId: 42161, contracts: 2, totalTx: 3200, pendingTx: 8, avgGas: '0.1 Gwei', blockHeight: 156789012, status: 'degraded' as const },
];

const CONTRACT_EVENTS = [
  { time: '2分钟前', chain: 'Ethereum', contract: '0x742d...3a1b', event: 'Transfer', from: '0xabc...123', to: '0xdef...456', value: '1,000 USDC', status: 'confirmed' },
  { time: '5分钟前', chain: 'Polygon', contract: '0x9i0j...1k2l', event: 'Mint', from: '-', to: '0x789...012', value: '500 RWA', status: 'confirmed' },
  { time: '8分钟前', chain: 'Ethereum', contract: '0x5k3m...7n9p', event: 'Redeem', from: '0x345...678', to: '-', value: '2,000 USDC', status: 'confirmed' },
  { time: '15分钟前', chain: 'Arbitrum', contract: '0x2p4q...6r7s', event: 'Dividend', from: '-', to: 'All holders', value: '$15,000', status: 'pending' },
  { time: '30分钟前', chain: 'Ethereum', contract: '0x742d...3a1b', event: 'Freeze', from: '0xadmin...xxx', to: '-', value: '-', status: 'confirmed' },
];

const BALANCE_MONITORS = [
  { contract: '全球美元货币市场基金', chain: 'Ethereum', balance: '5,000,000 RWA', usdValue: '$5,200,000', change24h: '+0.5%', holders: 312 },
  { contract: '全球美元货币市场基金', chain: 'Polygon', balance: '2,000,000 RWA', usdValue: '$2,100,000', change24h: '+0.3%', holders: 156 },
  { contract: '亚太投资级债券基金', chain: 'Ethereum', balance: '3,000,000 RWA', usdValue: '$3,100,000', change24h: '-0.2%', holders: 203 },
  { contract: '亚太投资级债券基金', chain: 'Arbitrum', balance: '1,500,000 RWA', usdValue: '$1,500,000', change24h: '+0.1%', holders: 87 },
];

export default function OnChainMonitorPage() {
  const PAGE_SIZE = 4;
  const [balancePage, setBalancePage] = useState(1);
  const paginatedBalances = useMemo(
    () => BALANCE_MONITORS.slice((balancePage - 1) * PAGE_SIZE, balancePage * PAGE_SIZE),
    [balancePage]
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Activity className="h-6 w-6 text-primary" />链上监控面板</h1>
        <p className="text-muted-foreground mt-1">实时监控所有合约的交易、余额和事件</p>
      </div>

      {/* Chain Status */}
      <div className="grid grid-cols-3 gap-4">
        {CHAIN_MONITORS.map(c => (
          <Card key={c.chainId}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Link2 className="h-4 w-4" />{c.chain}</CardTitle>
                <Badge className={c.status === 'healthy' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
                  {c.status === 'healthy' ? <><CheckCircle className="h-3 w-3 mr-1" />正常</> : <><AlertTriangle className="h-3 w-3 mr-1" />降级</>}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div><span className="text-muted-foreground">合约数:</span> <span className="font-medium">{c.contracts}</span></div>
                <div><span className="text-muted-foreground">总交易:</span> <span className="font-medium">{c.totalTx.toLocaleString()}</span></div>
                <div><span className="text-muted-foreground">待处理:</span> <span className="font-medium">{c.pendingTx}</span></div>
                <div><span className="text-muted-foreground">Gas:</span> <span className="font-medium">{c.avgGas}</span></div>
                <div className="col-span-2"><span className="text-muted-foreground">区块高度:</span> <span className="font-mono text-xs">{c.blockHeight.toLocaleString()}</span></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Contract Balances */}
      <Card>
        <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Database className="h-5 w-5" />合约余额监控</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full">
            <thead><tr className="border-b">
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">合约</th>
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">链</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">余额</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">USD价值</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">24h变化</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">持有人</th>
            </tr></thead>
            <tbody>
              {paginatedBalances.map((b, i) => (
                <tr key={i} className="border-b">
                  <td className="py-3 text-sm font-medium">{b.contract}</td>
                  <td className="py-3"><Badge variant="outline" className="text-xs">{b.chain}</Badge></td>
                  <td className="py-3 text-right text-sm">{b.balance}</td>
                  <td className="py-3 text-right text-sm">{b.usdValue}</td>
                  <td className="py-3 text-right text-sm"><span className={b.change24h.startsWith('+') ? 'text-green-600' : 'text-red-600'}>{b.change24h.startsWith('+') ? <ArrowUpRight className="h-3 w-3 inline" /> : <ArrowDownRight className="h-3 w-3 inline" />}{b.change24h}</span></td>
                  <td className="py-3 text-right text-sm">{b.holders}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <DataPagination
            currentPage={balancePage}
            pageSize={PAGE_SIZE}
            totalItems={BALANCE_MONITORS.length}
            onPageChange={setBalancePage}
          />
        </CardContent>
      </Card>

      {/* Recent Events */}
      <Card>
        <CardHeader><CardTitle className="text-lg flex items-center gap-2"><BarChart3 className="h-5 w-5" />最近事件</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-2">
            {CONTRACT_EVENTS.map((e, i) => (
              <div key={i} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-16">{e.time}</span>
                  <Badge variant="outline" className="text-xs">{e.chain}</Badge>
                  <Badge className="bg-blue-100 text-blue-700 text-xs">{e.event}</Badge>
                  <span className="text-xs font-mono text-muted-foreground">{e.contract}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm">{e.value}</span>
                  <Badge className={e.status === 'confirmed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>{e.status === 'confirmed' ? '已确认' : '待确认'}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
