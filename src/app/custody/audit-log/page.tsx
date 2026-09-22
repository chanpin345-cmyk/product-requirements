'use client';

import { useEffect, useMemo, useState } from 'react';
import { ScrollText, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useWarehouseTokenizationSignal } from '@/lib/warehouse-tokenization';
import { getCustodyInstructions } from '@/lib/custody-ledger';

/**
 * RWA 代币托管钱包系统 · 操作日志（V8.1）：
 * 全部托管指令的执行审计——谁在哪个门户何时确认了哪条指令、指令内容与执行状态。
 */
export default function CustodyAuditLogPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<'all' | 'done'>('all');

  useEffect(() => setMounted(true), []);

  const instructions = useMemo(() => { void warehouseSignal; return mounted ? getCustodyInstructions() : []; }, [mounted, warehouseSignal]);

  const list = filter === 'all' ? instructions : instructions.filter((i) => (i.status ?? 'done') === 'done');
  const failedCount = instructions.filter((i) => i.status === 'failed').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ScrollText className="h-6 w-6 text-indigo-600" />
        <div>
          <h1 className="text-lg font-semibold text-gray-900">RWA 代币托管钱包系统 · 操作日志</h1>
          <p className="text-xs text-gray-500">全部托管指令的执行审计（来源门户 / 发起人 / 指令内容 / 执行状态）</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant={filter === 'all' ? 'default' : 'outline'} className={filter === 'all' ? 'h-7 text-xs bg-indigo-600 hover:bg-indigo-700' : 'h-7 text-xs'} onClick={() => setFilter('all')}>
                全部 {instructions.length}
              </Button>
              <Button size="sm" variant={filter === 'done' ? 'default' : 'outline'} className={filter === 'done' ? 'h-7 text-xs bg-indigo-600 hover:bg-indigo-700' : 'h-7 text-xs'} onClick={() => setFilter('done')}>
                执行成功
              </Button>
            </div>
            {failedCount > 0 && (
              <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-[10px]">{failedCount} 条指令执行失败 · 待重试</Badge>
            )}
          </div>

          <div className="space-y-2">
            {list.length === 0 ? (
              <div className="text-center text-sm text-gray-400 py-10">
                暂无托管指令记录——在各门户页面发起确认指令（转币入池 / 解押释放 / 销毁）后将在此留痕
              </div>
            ) : (
              list.map((i) => {
                const status = (i as { status?: 'confirmed' | 'executing' | 'done' | 'failed' }).status ?? 'done';
                return (
                  <div key={i.id} className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                      <span className="font-medium text-gray-800">{i.action}</span>
                      <Badge className={`text-[10px] ${status === 'done' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100' : status === 'failed' ? 'bg-red-100 text-red-700 hover:bg-red-100' : 'bg-blue-100 text-blue-700 hover:bg-blue-100'}`}>
                        {status === 'done' ? '已执行' : status === 'failed' ? '执行失败' : status === 'executing' ? '执行中' : '已受理'}
                      </Badge>
                      <span className="text-xs text-gray-400 ml-auto whitespace-nowrap">{new Date(i.at).toLocaleString('zh-CN')}</span>
                    </div>
                    <div className="text-xs text-gray-600">{i.detail}</div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-400">
                      <span>仓单 {i.receiptNo}</span>
                      <span>来源：{i.sourcePortal}</span>
                      <span>发起人：{i.confirmedBy}</span>
                      <span>执行方：RWA 托管系统</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
