'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DataPagination } from '@/components/common/data-pagination';
import {
  Activity,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Server,
  Database,
  Zap,
  BarChart3,
} from 'lucide-react';

const healthMetrics = {
  apiResponseTime: { current: 245, avg24h: 312, p99: 890, unit: 'ms', status: 'healthy' as const },
  transactionSuccessRate: { current: 99.2, avg24h: 98.8, target: 99.0, unit: '%', status: 'healthy' as const },
  errorRate: { current: 0.8, avg24h: 1.2, threshold: 2.0, unit: '%', status: 'healthy' as const },
  uptime: { current: 99.99, avg30d: 99.97, sla: 99.9, unit: '%', status: 'healthy' as const },
};

const apiEndpoints = [
  { path: '/api/v1/assets', method: 'GET', avgMs: 120, p99Ms: 340, successRate: 99.8, requests24h: 12500 },
  { path: '/api/v1/subscribe', method: 'POST', avgMs: 380, p99Ms: 1200, successRate: 98.5, requests24h: 890 },
  { path: '/api/v1/redeem', method: 'POST', avgMs: 420, p99Ms: 1500, successRate: 97.8, requests24h: 320 },
  { path: '/api/v1/kyc/submit', method: 'POST', avgMs: 560, p99Ms: 2100, successRate: 96.2, requests24h: 150 },
  { path: '/api/v1/whitelist', method: 'GET', avgMs: 95, p99Ms: 280, successRate: 99.9, requests24h: 8900 },
  { path: '/api/v1/positions', method: 'GET', avgMs: 210, p99Ms: 650, successRate: 99.1, requests24h: 15200 },
];

const recentErrors = [
  { time: '2024-08-28 14:23:45', path: '/api/v1/subscribe', code: 500, message: 'Chain timeout: Ethereum mainnet gas estimation failed', count: 3 },
  { time: '2024-08-28 13:15:22', path: '/api/v1/kyc/submit', code: 422, message: 'Document OCR processing failed: blurry image', count: 1 },
  { time: '2024-08-28 11:05:33', path: '/api/v1/redeem', code: 503, message: 'Smart contract interaction timeout', count: 2 },
  { time: '2024-08-28 09:42:18', path: '/api/v1/assets', code: 504, message: 'Database connection pool exhausted', count: 5 },
];

const systemResources = [
  { name: 'API Server', cpu: 35, memory: 62, status: 'healthy' as const },
  { name: 'Database (PostgreSQL)', cpu: 28, memory: 71, status: 'healthy' as const },
  { name: 'Redis Cache', cpu: 12, memory: 45, status: 'healthy' as const },
  { name: 'IPFS Node', cpu: 48, memory: 55, status: 'healthy' as const },
  { name: 'Blockchain RPC', cpu: 56, memory: 68, status: 'warning' as const },
];

export default function AdminHealthPage() {
  const [timeRange] = useState('24h');
  const [apiPage, setApiPage] = useState(1);
  const PAGE_SIZE = 5;

  const paginatedApiEndpoints = useMemo(
    () => apiEndpoints.slice((apiPage - 1) * PAGE_SIZE, apiPage * PAGE_SIZE),
    [apiPage]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">平台健康度监控</h1>
        <p className="text-gray-500 mt-1">API响应时间、交易成功率、错误率等系统指标</p>
      </div>

      {/* Core Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500">API 平均响应时间</p>
              <Zap className="h-4 w-4 text-green-500" />
            </div>
            <p className="text-2xl font-bold">{healthMetrics.apiResponseTime.current}ms</p>
            <p className="text-xs text-gray-400">24h平均: {healthMetrics.apiResponseTime.avg24h}ms | P99: {healthMetrics.apiResponseTime.p99}ms</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500">交易成功率</p>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </div>
            <p className="text-2xl font-bold">{healthMetrics.transactionSuccessRate.current}%</p>
            <p className="text-xs text-gray-400">24h平均: {healthMetrics.transactionSuccessRate.avg24h}% | 目标: {healthMetrics.transactionSuccessRate.target}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500">错误率</p>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <p className="text-2xl font-bold">{healthMetrics.errorRate.current}%</p>
            <p className="text-xs text-gray-400">24h平均: {healthMetrics.errorRate.avg24h}% | 阈值: {healthMetrics.errorRate.threshold}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500">系统可用性</p>
              <Server className="h-4 w-4 text-green-500" />
            </div>
            <p className="text-2xl font-bold">{healthMetrics.uptime.current}%</p>
            <p className="text-xs text-gray-400">30天平均: {healthMetrics.uptime.avg30d}% | SLA: {healthMetrics.uptime.sla}%</p>
          </CardContent>
        </Card>
      </div>

      {/* System Resources */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">系统资源状态</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {systemResources.map(srv => (
              <div key={srv.name} className="flex items-center gap-4">
                <div className="w-44">
                  <p className="text-sm font-medium">{srv.name}</p>
                </div>
                <div className="flex-1 grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-500">CPU</span>
                      <span className="text-xs">{srv.cpu}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div className={`h-2 rounded-full ${srv.cpu > 70 ? 'bg-red-500' : srv.cpu > 50 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${srv.cpu}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-500">内存</span>
                      <span className="text-xs">{srv.memory}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div className={`h-2 rounded-full ${srv.memory > 80 ? 'bg-red-500' : srv.memory > 60 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${srv.memory}%` }} />
                    </div>
                  </div>
                </div>
                <Badge className={srv.status === 'healthy' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
                  {srv.status === 'healthy' ? '正常' : '警告'}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* API Endpoints */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">API 端点监控 ({timeRange})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">端点</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">方法</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">平均响应</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">P99</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">成功率</th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">请求数</th>
                </tr>
              </thead>
              <tbody>
                {paginatedApiEndpoints.map(ep => (
                  <tr key={ep.path + ep.method} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm font-mono">{ep.path}</td>
                    <td className="py-3 px-4"><Badge variant="outline" className={ep.method === 'GET' ? 'text-green-600' : 'text-blue-600'}>{ep.method}</Badge></td>
                    <td className="py-3 px-4 text-right text-sm">{ep.avgMs}ms</td>
                    <td className="py-3 px-4 text-right text-sm">{ep.p99Ms}ms</td>
                    <td className="py-3 px-4 text-right text-sm"><span className={ep.successRate >= 99 ? 'text-green-600' : ep.successRate >= 97 ? 'text-amber-600' : 'text-red-600'}>{ep.successRate}%</span></td>
                    <td className="py-3 px-4 text-right text-sm">{ep.requests24h.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataPagination
            currentPage={apiPage}
            pageSize={PAGE_SIZE}
            totalItems={apiEndpoints.length}
            onPageChange={setApiPage}
          />
        </CardContent>
      </Card>

      {/* Recent Errors */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">最近错误</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentErrors.map((err, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-red-50 rounded-lg">
                <XCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm">{err.path}</span>
                    <Badge className="bg-red-100 text-red-700">{err.code}</Badge>
                    {err.count > 1 && <Badge variant="outline" className="text-red-600">{err.count}次</Badge>}
                  </div>
                  <p className="text-sm text-gray-700 mt-1">{err.message}</p>
                  <p className="text-xs text-gray-400 mt-1">{err.time}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
