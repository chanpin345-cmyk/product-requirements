'use client';

import { useEffect, useMemo, useState } from 'react';
import { Flame, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 销毁信息（汇银供应链金融后台）
 * 全部销毁记录：发行方主动销毁（所有未质押代币均可销毁）+ 汇银到期处置解押后自行销毁
 */
export default function ScfBurnsPage() {
  useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const records = useMemo(() => {
    if (!mounted) return [];
    return getAllReceiptsWithState()
      .filter(({ state }) => state.burnHistory.length > 0)
      .flatMap(({ receipt, state }) =>
        state.burnHistory.map((b) => ({ ...b, receiptName: receipt.name, receiptNo: receipt.receiptNo, ownerCompany: receipt.ownerCompany })),
      )
      .sort((a, b) => new Date(b.burnedAt).getTime() - new Date(a.burnedAt).getTime());
  }, [mounted]);

  const issuerBurns = records.filter((r) => r.burnedBy === 'issuer');
  const huiyinBurns = records.filter((r) => r.burnedBy === 'huiyin');

  const renderList = (list: typeof records, emptyText: string) => (
    <div className="space-y-2">
      {list.length === 0 ? (
        <p className="text-sm text-gray-400 text-center py-8">{emptyText}</p>
      ) : (
        list.map((r) => (
          <div key={r.id} className="border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-gray-900 font-mono">{r.receiptNo}</span>
                <span className="text-xs text-gray-400 font-mono">{r.receiptNo}</span>
                <Badge className={r.burnedBy === 'huiyin' ? 'bg-purple-100 text-purple-800 hover:bg-purple-100' : 'bg-red-100 text-red-800 hover:bg-red-100'}>
                  {r.burnedBy === 'huiyin' ? '汇银到期处置销毁' : '发行方主动销毁'}
                </Badge>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                销毁 {formatTokenAmount(r.burnedTokenAmount)} 个代币 · <span className="font-mono">{r.burnTxHash}</span> · 归属商家 {r.ownerCompany}
              </div>
            </div>
            <div className="text-xs text-gray-400 whitespace-nowrap">
              {new Date(r.burnedAt).toLocaleString('zh-CN')}
            </div>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Flame className="h-6 w-6 text-red-600" />
          销毁信息
        </h1>
      </div>

      {/* V9.111 销毁本期全关：历史留痕只读保留，本期不产生新销毁 */}
      <div className="rounded-xl border-2 border-gray-300 bg-gray-50 p-4 flex items-start gap-3">
        <div className="h-10 w-10 rounded-lg bg-gray-400 text-white flex items-center justify-center shrink-0">
          <Flame className="h-5 w-5" />
        </div>
        <div>
          <div className="font-semibold text-gray-700">销毁功能本期暂不可用</div>
          <div className="text-xs text-gray-500 mt-0.5">销毁入口已下线（商户与汇银侧均不可操作）；本页保留历史销毁留痕只读展示，本期不产生新销毁记录。功能保留，后续版本按需开启。</div>
        </div>
      </div>

      {!mounted ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">销毁记录（{records.length}）</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="all">
              <TabsList>
                <TabsTrigger value="all">全部（{records.length}）</TabsTrigger>
                <TabsTrigger value="issuer">发行方主动销毁（{issuerBurns.length}）</TabsTrigger>
                <TabsTrigger value="huiyin">汇银到期处置销毁（{huiyinBurns.length}）</TabsTrigger>
              </TabsList>
              <TabsContent value="all" className="mt-4">
                {renderList(records, '暂无销毁记录')}
              </TabsContent>
              <TabsContent value="issuer" className="mt-4">
                {renderList(issuerBurns, '暂无发行方销毁记录')}
              </TabsContent>
              <TabsContent value="huiyin" className="mt-4">
                {renderList(huiyinBurns, '暂无汇银销毁记录')}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
