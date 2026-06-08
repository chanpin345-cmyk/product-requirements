'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Brain, TrendingUp, Shield, Target, Sparkles, ArrowRight, Star, BarChart3, PieChart } from 'lucide-react';

interface Recommendation {
  id: string;
  name: string;
  type: string;
  riskLevel: 'low' | 'medium' | 'high';
  apy: string;
  matchScore: number;
  reason: string;
  minInvestment: string;
  lockPeriod: string;
  chain: string[];
}

const RECOMMENDATIONS: Recommendation[] = [
  { id: 'r1', name: '全球美元货币市场基金', type: '货币市场基金', riskLevel: 'low', apy: '4.2%', matchScore: 95, reason: '与您的低风险偏好高度匹配，提供稳定收益，流动性优秀', minInvestment: '$100', lockPeriod: 'T+1', chain: ['Ethereum', 'Polygon'] },
  { id: 'r2', name: '亚太投资级债券基金', type: '债券基金', riskLevel: 'low', apy: '5.8%', matchScore: 88, reason: '基于您现有的债券持仓，分散亚太地区信用风险', minInvestment: '$1,000', lockPeriod: '30天', chain: ['Ethereum', 'Arbitrum'] },
  { id: 'r3', name: '绿色能源基础设施基金', type: '基础设施基金', riskLevel: 'medium', apy: '7.5%', matchScore: 72, reason: 'ESG主题投资，与您关注的绿色能源领域吻合，长期稳定分红', minInvestment: '$10,000', lockPeriod: '180天', chain: ['Ethereum'] },
  { id: 'r4', name: '标普500指数ETF', type: 'ETF', riskLevel: 'medium', apy: '10.2%', matchScore: 65, reason: '可提升组合收益，但波动性较高，建议配置不超过30%', minInvestment: '$500', lockPeriod: '7天', chain: ['Ethereum', 'Polygon'] },
  { id: 'r5', name: '科技创新股权基金', type: '股权基金', riskLevel: 'high', apy: '15.0%', matchScore: 42, reason: '高风险高收益产品，与您当前风险偏好差距较大，建议谨慎', minInvestment: '$50,000', lockPeriod: '365天', chain: ['Ethereum', 'Optimism'] },
];

const RISK_LABELS = { low: { label: '低风险', color: 'bg-green-100 text-green-700' }, medium: { label: '中风险', color: 'bg-amber-100 text-amber-700' }, high: { label: '高风险', color: 'bg-red-100 text-red-700' } };

export default function SmartAdvisorPage() {
  const [riskTolerance, setRiskTolerance] = useState([30]);
  const [investmentHorizon, setInvestmentHorizon] = useState('medium');

  const riskLabel = riskTolerance[0] <= 30 ? '保守型' : riskTolerance[0] <= 60 ? '稳健型' : '积极型';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Brain className="h-6 w-6 text-primary" />智能投顾</h1>
        <p className="text-muted-foreground mt-1">基于您的风险偏好和持仓，为您推荐最适合的RWA投资产品</p>
      </div>

      {/* Risk Profile Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2"><Target className="h-5 w-5" />风险偏好评估</CardTitle>
          <CardDescription>调整风险偏好，获取个性化推荐</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">风险承受能力</span>
              <Badge variant="outline" className="text-sm">{riskLabel} ({riskTolerance[0]}分)</Badge>
            </div>
            <Slider value={riskTolerance} onValueChange={setRiskTolerance} max={100} step={10} className="w-full" />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>保守型</span><span>稳健型</span><span>积极型</span>
            </div>
          </div>
          <div>
            <span className="text-sm font-medium">投资期限偏好</span>
            <div className="flex gap-2 mt-2">
              {[
                { value: 'short', label: '短期（<3个月）' },
                { value: 'medium', label: '中期（3-12个月）' },
                { value: 'long', label: '长期（>12个月）' },
              ].map(opt => (
                <Button key={opt.value} variant={investmentHorizon === opt.value ? 'default' : 'outline'} size="sm" onClick={() => setInvestmentHorizon(opt.value)}>
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <PieChart className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs text-muted-foreground">当前持仓</p>
              <p className="font-semibold">5 项</p>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <Shield className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs text-muted-foreground">风险敞口</p>
              <p className="font-semibold">中低</p>
            </div>
            <div className="text-center p-3 bg-muted/50 rounded-lg">
              <BarChart3 className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-xs text-muted-foreground">组合APY</p>
              <p className="font-semibold text-green-600">6.8%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recommendations */}
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2 mb-4"><Sparkles className="h-5 w-5 text-primary" />为您推荐</h2>
        <div className="space-y-4">
          {RECOMMENDATIONS.map(rec => (
            <Card key={rec.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold text-lg">{rec.name}</h3>
                      <Badge className={RISK_LABELS[rec.riskLevel].color}>{RISK_LABELS[rec.riskLevel].label}</Badge>
                      <Badge variant="outline">{rec.type}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">{rec.reason}</p>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3 text-green-500" />年化: <span className="font-semibold text-green-600">{rec.apy}</span></span>
                      <span>最低: {rec.minInvestment}</span>
                      <span>锁仓: {rec.lockPeriod}</span>
                      <span>链: {rec.chain.join(', ')}</span>
                    </div>
                  </div>
                  <div className="text-center ml-4">
                    <div className="relative w-16 h-16">
                      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
                        <circle cx="18" cy="18" r="16" fill="none" stroke="#e5e7eb" strokeWidth="3" />
                        <circle cx="18" cy="18" r="16" fill="none" stroke={rec.matchScore >= 80 ? '#22c55e' : rec.matchScore >= 60 ? '#f59e0b' : '#ef4444'} strokeWidth="3" strokeDasharray={`${rec.matchScore} ${100 - rec.matchScore}`} strokeLinecap="round" />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-sm font-bold">{rec.matchScore}</span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">匹配度</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
