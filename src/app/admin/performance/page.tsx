'use client';

import { useState, useEffect } from 'react';
import { Activity, Gauge, Clock, AlertTriangle, TrendingDown, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

interface VitalMetric {
  name: string;
  value: number;
  unit: string;
  rating: 'good' | 'needs-improvement' | 'poor';
  threshold: { good: number; poor: number };
  description: string;
}

function getRatingColor(rating: string) {
  switch (rating) {
    case 'good': return 'text-green-500';
    case 'needs-improvement': return 'text-yellow-500';
    case 'poor': return 'text-red-500';
    default: return 'text-muted-foreground';
  }
}

function getRatingBg(rating: string) {
  switch (rating) {
    case 'good': return 'bg-green-500/10';
    case 'needs-improvement': return 'bg-yellow-500/10';
    case 'poor': return 'bg-red-500/10';
    default: return 'bg-muted';
  }
}

function getRatingLabel(rating: string) {
  switch (rating) {
    case 'good': return '良好';
    case 'needs-improvement': return '需优化';
    case 'poor': return '较差';
    default: return '未知';
  }
}

export default function PerformancePage() {
  const [mounted, setMounted] = useState(false);
  const [metrics, setMetrics] = useState<VitalMetric[]>([]);
  const [lastRefresh, setLastRefresh] = useState('');

  const simulateMetrics = () => {
    const now = new Date().toLocaleTimeString('zh-CN');
    setLastRefresh(now);
    const raw: Array<{ name: string; value: number; unit: string; threshold: { good: number; poor: number }; description: string }> = [
      {
        name: 'LCP (最大内容绘制)',
        value: 1.2 + Math.random() * 2,
        unit: 's',
        threshold: { good: 2.5, poor: 4.0 },
        description: '衡量加载性能，表示最大内容元素的渲染时间',
      },
      {
        name: 'FID (首次输入延迟)',
        value: 30 + Math.random() * 200,
        unit: 'ms',
        threshold: { good: 100, poor: 300 },
        description: '衡量交互性，表示用户首次交互到浏览器响应的延迟',
      },
      {
        name: 'CLS (累积布局偏移)',
        value: Math.random() * 0.3,
        unit: '',
        threshold: { good: 0.1, poor: 0.25 },
        description: '衡量视觉稳定性，表示页面内容意外移动的程度',
      },
      {
        name: 'INP (交互到下一次绘制)',
        value: 50 + Math.random() * 300,
        unit: 'ms',
        threshold: { good: 200, poor: 500 },
        description: '衡量整体交互响应性，表示用户交互到下一次绘制的延迟',
      },
      {
        name: 'TTFB (首字节时间)',
        value: 100 + Math.random() * 500,
        unit: 'ms',
        threshold: { good: 800, poor: 1800 },
        description: '衡量服务器响应速度，表示从请求到接收第一个字节的时间',
      },
      {
        name: 'FCP (首次内容绘制)',
        value: 0.5 + Math.random() * 2,
        unit: 's',
        threshold: { good: 1.8, poor: 3.0 },
        description: '衡量加载性能，表示首次绘制内容（文字/图片）的时间',
      },
    ];
    const result: VitalMetric[] = raw.map(m => {
      const rating: VitalMetric['rating'] = m.value <= m.threshold.good ? 'good' : m.value <= m.threshold.poor ? 'needs-improvement' : 'poor';
      return { ...m, rating };
    });
    setMetrics(result);
  };

  useEffect(() => {
    setMounted(true);
    simulateMetrics();
  }, []);

  if (!mounted) return null;

  const goodCount = metrics.filter(m => m.rating === 'good').length;
  const overallScore = Math.round((goodCount / metrics.length) * 100);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">性能监控</h1>
          <p className="text-sm text-muted-foreground mt-1">Web Vitals 实时指标监控</p>
        </div>
        <button onClick={simulateMetrics} className="flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm hover:bg-primary/90">
          <RefreshCw className="h-4 w-4" />
          刷新数据
        </button>
      </div>

      {/* Overall Score */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-8">
            <div className="relative h-32 w-32">
              <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128">
                <circle cx="64" cy="64" r="56" fill="none" stroke="currentColor" className="text-muted/30" strokeWidth="8" />
                <circle cx="64" cy="64" r="56" fill="none" stroke="currentColor" className={overallScore >= 80 ? 'text-green-500' : overallScore >= 50 ? 'text-yellow-500' : 'text-red-500'} strokeWidth="8" strokeDasharray={`${overallScore * 3.52} 352`} strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold">{overallScore}</span>
                <span className="text-xs text-muted-foreground">总评分</span>
              </div>
            </div>
            <div className="flex-1 space-y-3">
              <div className="flex gap-4">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-green-500" />
                  <span className="text-sm">良好: {metrics.filter(m => m.rating === 'good').length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-yellow-500" />
                  <span className="text-sm">需优化: {metrics.filter(m => m.rating === 'needs-improvement').length}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-red-500" />
                  <span className="text-sm">较差: {metrics.filter(m => m.rating === 'poor').length}</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                上次刷新: {lastRefresh} | 数据来源: 模拟 Web Vitals API
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((metric) => (
          <Card key={metric.name}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">{metric.name}</CardTitle>
                <span className={`text-xs px-2 py-0.5 rounded-full ${getRatingBg(metric.rating)} ${getRatingColor(metric.rating)}`}>
                  {getRatingLabel(metric.rating)}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-1 mb-2">
                <span className={`text-3xl font-bold ${getRatingColor(metric.rating)}`}>
                  {metric.unit === 's' ? metric.value.toFixed(2) : Math.round(metric.value)}
                </span>
                <span className="text-sm text-muted-foreground">{metric.unit}</span>
              </div>
              <Progress 
                value={Math.min(100, (metric.value / metric.threshold.poor) * 50)} 
                className="h-2 mb-2" 
              />
              <p className="text-xs text-muted-foreground">{metric.description}</p>
              <div className="flex gap-4 mt-2 text-xs text-muted-foreground">
                <span>良好: &le;{metric.threshold.good}{metric.unit}</span>
                <span>较差: &gt;{metric.threshold.poor}{metric.unit}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Performance History (Simulated) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">性能趋势 (24h)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {['LCP', 'FID', 'CLS', 'INP'].map(name => {
              const vals = Array.from({ length: 24 }, () => 30 + Math.random() * 70);
              return (
                <div key={name} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-10">{name}</span>
                  <div className="flex-1 flex gap-0.5 items-end h-8">
                    {vals.map((v, i) => (
                      <div key={i} className={`flex-1 rounded-sm ${v > 80 ? 'bg-red-500/40' : v > 50 ? 'bg-yellow-500/40' : 'bg-green-500/40'}`} style={{ height: `${v}%` }} />
                    ))}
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
