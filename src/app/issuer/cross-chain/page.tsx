'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Globe, ArrowRight, CheckCircle, Clock, AlertTriangle, Zap, Layers, ShieldCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface ChainDeployment {
  chain: string;
  chainId: number;
  status: 'deployed' | 'pending' | 'not_deployed';
  contractAddress: string;
  deployedAt: string;
  tokenSupply: string;
  holders: number;
  tvl: string;
}

const MOCK_ASSETS = [
  { id: 'a1', name: '全球美元货币市场基金', chains: [
    { chain: 'Ethereum', chainId: 1, status: 'deployed' as const, contractAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18', deployedAt: '2025-12-01', tokenSupply: '5,000,000', holders: 312, tvl: '$5.2M' },
    { chain: 'Polygon', chainId: 137, status: 'deployed' as const, contractAddress: '0x9i0j23k4l5m6n7o8p9q0r1s2t3u4v5w6', deployedAt: '2026-01-15', tokenSupply: '2,000,000', holders: 156, tvl: '$2.1M' },
    { chain: 'Arbitrum', chainId: 42161, status: 'pending' as const, contractAddress: '-', deployedAt: '-', tokenSupply: '-', holders: 0, tvl: '-' },
  ]},
  { id: 'a2', name: '亚太投资级债券基金', chains: [
    { chain: 'Ethereum', chainId: 1, status: 'deployed' as const, contractAddress: '0x5k3m7n9p1q3r5s7t9u1v3w5x7y9z1a3b', deployedAt: '2026-02-01', tokenSupply: '3,000,000', holders: 203, tvl: '$3.1M' },
    { chain: 'Arbitrum', chainId: 42161, status: 'deployed' as const, contractAddress: '0x2p4q6r8s0t2u4v6w8x0y2z4a6b8c0d2e', deployedAt: '2026-03-10', tokenSupply: '1,500,000', holders: 87, tvl: '$1.5M' },
    { chain: 'Optimism', chainId: 10, status: 'not_deployed' as const, contractAddress: '-', deployedAt: '-', tokenSupply: '-', holders: 0, tvl: '-' },
  ]},
];

const AVAILABLE_CHAINS = [
  { chain: 'Ethereum', chainId: 1, gasEstimate: '~0.05 ETH' },
  { chain: 'Polygon', chainId: 137, gasEstimate: '~2 MATIC' },
  { chain: 'Arbitrum', chainId: 42161, gasEstimate: '~0.01 ETH' },
  { chain: 'Optimism', chainId: 10, gasEstimate: '~0.01 ETH' },
  { chain: 'Avalanche', chainId: 43114, gasEstimate: '~0.5 AVAX' },
  { chain: 'BSC', chainId: 56, gasEstimate: '~0.01 BNB' },
];

export default function CrossChainPage() {
  const [showDeploy, setShowDeploy] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null);
  const [deploying, setDeploying] = useState(false);

  const handleDeploy = () => {
    setDeploying(true);
    setTimeout(() => {
      setDeploying(false);
      setShowDeploy(false);
      toast.success('部署请求已提交', {
        description: '跨链部署请求已进入处理队列，预计 5-10 分钟内完成。',
      });
    }, 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Globe className="h-6 w-6 text-primary" />跨链部署管理</h1>
        <p className="text-muted-foreground mt-1">一键将RWA产品部署到新链</p>
      </div>

      {/* Available Chains */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2"><Layers className="h-5 w-5" />支持链列表</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-3">
            {AVAILABLE_CHAINS.map(c => (
              <div key={c.chainId} className="p-3 border rounded-lg hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{c.chain}</span>
                  <Badge variant="outline" className="text-xs">Chain ID: {c.chainId}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">预估Gas: {c.gasEstimate}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Asset Deployments */}
      {MOCK_ASSETS.map(asset => (
        <Card key={asset.id}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">{asset.name}</CardTitle>
              <Button size="sm" className="gap-1" onClick={() => { setSelectedAsset(asset.id); setShowDeploy(true); }}><Zap className="h-3 w-3" />部署到新链</Button>
            </div>
          </CardHeader>
          <CardContent>
            <table className="w-full">
              <thead><tr className="border-b">
                <th className="text-left py-2 text-sm font-medium text-muted-foreground">链</th>
                <th className="text-left py-2 text-sm font-medium text-muted-foreground">合约地址</th>
                <th className="text-right py-2 text-sm font-medium text-muted-foreground">代币供应</th>
                <th className="text-right py-2 text-sm font-medium text-muted-foreground">持有人</th>
                <th className="text-right py-2 text-sm font-medium text-muted-foreground">TVL</th>
                <th className="text-center py-2 text-sm font-medium text-muted-foreground">状态</th>
              </tr></thead>
              <tbody>
                {asset.chains.map((ch, i) => (
                  <tr key={i} className="border-b">
                    <td className="py-3 text-sm font-medium flex items-center gap-1"><Globe className="h-3 w-3 text-gray-400" />{ch.chain}</td>
                    <td className="py-3 text-sm font-mono text-xs">{ch.contractAddress !== '-' ? `${ch.contractAddress.slice(0, 10)}...${ch.contractAddress.slice(-6)}` : '-'}</td>
                    <td className="py-3 text-right text-sm">{ch.tokenSupply}</td>
                    <td className="py-3 text-right text-sm">{ch.holders}</td>
                    <td className="py-3 text-right text-sm">{ch.tvl}</td>
                    <td className="py-3 text-center">
                      {ch.status === 'deployed' && <Badge className="bg-green-100 text-green-700 gap-1"><CheckCircle className="h-3 w-3" />已部署</Badge>}
                      {ch.status === 'pending' && <Badge className="bg-amber-100 text-amber-700 gap-1"><Clock className="h-3 w-3" />部署中</Badge>}
                      {ch.status === 'not_deployed' && <Badge variant="outline">未部署</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ))}

      {/* Deploy Dialog */}
      <Dialog open={showDeploy} onOpenChange={setShowDeploy}>
        <DialogContent>
          <DialogHeader><DialogTitle>部署到新链</DialogTitle><DialogDescription>选择目标链并确认部署</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              {AVAILABLE_CHAINS.filter(c => c.chain !== 'Ethereum').map(c => (
                <label key={c.chainId} className="flex items-center justify-between p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
                  <div className="flex items-center gap-2">
                    <input type="radio" name="chain" className="accent-primary" />
                    <span className="text-sm font-medium">{c.chain}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Gas: {c.gasEstimate}</span>
                </label>
              ))}
            </div>
            <div className="p-3 bg-amber-50 rounded-lg text-sm text-amber-700 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>跨链部署需要先通过DAO治理投票审批。部署后需要配置合规规则和投资者准入条件。</span>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDeploy(false)}>取消</Button>
              <Button onClick={handleDeploy} disabled={deploying} className="gap-1">
                {deploying ? <><Loader2 className="h-4 w-4 animate-spin" />部署中...</> : <><Zap className="h-4 w-4" />确认部署</>}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
