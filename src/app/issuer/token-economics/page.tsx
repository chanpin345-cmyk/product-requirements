'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { DataPagination } from '@/components/common/data-pagination';
import { Coins, Unlock, Vote, Clock, PieChart, TrendingUp, Users, AlertTriangle } from 'lucide-react';

export default function TokenEconomicsPage() {
  const PAGE_SIZE = 4;
  const [totalSupply] = useState(10000000);
  const [publicRatioArr, setPublicRatioArr] = useState([60]);
  const publicRatio = publicRatioArr[0];
  const [teamRatio] = useState(15);
  const [treasuryRatio] = useState(10);
  const [reserveRatio] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);

  const releaseSchedule = [
    { period: 'TGE (发行日)', public_: 20, team: 0, treasury: 10, reserve: 0 },
    { period: '第3个月', public_: 30, team: 0, treasury: 20, reserve: 0 },
    { period: '第6个月', public_: 50, team: 10, treasury: 30, reserve: 0 },
    { period: '第12个月', public_: 75, team: 25, treasury: 50, reserve: 10 },
    { period: '第24个月', public_: 100, team: 50, treasury: 75, reserve: 25 },
    { period: '第36个月', public_: 100, team: 100, treasury: 100, reserve: 50 },
  ];
  const paginatedReleaseSchedule = useMemo(
    () => releaseSchedule.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [currentPage]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Coins className="h-6 w-6 text-primary" />代币经济学设计器</h1>
        <p className="text-muted-foreground mt-1">可视化配置代币分配、释放计划和治理参数</p>
      </div>

      {/* Token Distribution */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2"><PieChart className="h-5 w-5" />代币分配</CardTitle>
          <CardDescription>总量: {totalSupply.toLocaleString()} tokens</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-1 h-8 rounded-lg overflow-hidden">
            <div className="bg-blue-500 flex items-center justify-center text-white text-xs font-medium" style={{ width: `${publicRatio}%` }}>公募 {publicRatio}%</div>
            <div className="bg-amber-500 flex items-center justify-center text-white text-xs font-medium" style={{ width: `${teamRatio}%` }}>团队 {teamRatio}%</div>
            <div className="bg-green-500 flex items-center justify-center text-white text-xs font-medium" style={{ width: `${treasuryRatio}%` }}>国库 {treasuryRatio}%</div>
            <div className="bg-purple-500 flex items-center justify-center text-white text-xs font-medium" style={{ width: `${reserveRatio}%` }}>储备 {reserveRatio}%</div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">公募比例</span>
              <span className="text-sm text-muted-foreground">{publicRatio}% ({(totalSupply * publicRatio / 100).toLocaleString()})</span>
            </div>
            <Slider value={publicRatioArr} onValueChange={setPublicRatioArr} max={80} min={30} step={5} />
          </div>
          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="p-3 bg-amber-50 rounded-lg"><p className="text-sm font-medium text-amber-700">团队代币</p><p className="text-lg font-bold">{teamRatio}%</p><p className="text-xs text-amber-600">{(totalSupply * teamRatio / 100).toLocaleString()} tokens</p></div>
            <div className="p-3 bg-green-50 rounded-lg"><p className="text-sm font-medium text-green-700">国库</p><p className="text-lg font-bold">{treasuryRatio}%</p><p className="text-xs text-green-600">{(totalSupply * treasuryRatio / 100).toLocaleString()} tokens</p></div>
            <div className="p-3 bg-purple-50 rounded-lg"><p className="text-sm font-medium text-purple-700">储备</p><p className="text-lg font-bold">{reserveRatio}%</p><p className="text-xs text-purple-600">{(totalSupply * reserveRatio / 100).toLocaleString()} tokens</p></div>
          </div>
        </CardContent>
      </Card>

      {/* Release Schedule */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2"><Unlock className="h-5 w-5" />释放计划</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full">
            <thead><tr className="border-b">
              <th className="text-left py-2 text-sm font-medium text-muted-foreground">期间</th>
              <th className="text-right py-2 text-sm font-medium text-blue-500">公募</th>
              <th className="text-right py-2 text-sm font-medium text-amber-500">团队</th>
              <th className="text-right py-2 text-sm font-medium text-green-500">国库</th>
              <th className="text-right py-2 text-sm font-medium text-purple-500">储备</th>
            </tr></thead>
            <tbody>
              {paginatedReleaseSchedule.map((s, i) => (
                <tr key={i} className="border-b">
                  <td className="py-2 text-sm">{s.period}</td>
                  <td className="py-2 text-right"><div className="flex items-center justify-end gap-1"><div className="h-2 bg-blue-200 rounded" style={{ width: `${s.public_ * 0.8}px` }} /><span className="text-sm">{s.public_}%</span></div></td>
                  <td className="py-2 text-right"><div className="flex items-center justify-end gap-1"><div className="h-2 bg-amber-200 rounded" style={{ width: `${s.team * 0.8}px` }} /><span className="text-sm">{s.team}%</span></div></td>
                  <td className="py-2 text-right"><div className="flex items-center justify-end gap-1"><div className="h-2 bg-green-200 rounded" style={{ width: `${s.treasury * 0.8}px` }} /><span className="text-sm">{s.treasury}%</span></div></td>
                  <td className="py-2 text-right"><div className="flex items-center justify-end gap-1"><div className="h-2 bg-purple-200 rounded" style={{ width: `${s.reserve * 0.8}px` }} /><span className="text-sm">{s.reserve}%</span></div></td>
                </tr>
              ))}
            </tbody>
          </table>
          <DataPagination
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={releaseSchedule.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      {/* Governance Parameters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2"><Vote className="h-5 w-5" />治理参数</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-sm">投票周期</span><span className="text-sm font-medium">7天</span></div>
              <div className="flex justify-between"><span className="text-sm">执行延迟</span><span className="text-sm font-medium">48小时</span></div>
              <div className="flex justify-between"><span className="text-sm">最低投票权重</span><span className="text-sm font-medium">1,000 tokens</span></div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-sm">法定人数</span><span className="text-sm font-medium">10% 总供应量</span></div>
              <div className="flex justify-between"><span className="text-sm">通过门槛</span><span className="text-sm font-medium">{'>'}50% 赞成票</span></div>
              <div className="flex justify-between"><span className="text-sm">提案保证金</span><span className="text-sm font-medium">5,000 tokens</span></div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
