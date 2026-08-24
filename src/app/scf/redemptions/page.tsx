'use client';

import { useEffect, useMemo, useState } from 'react';
import { Unlock, Loader2, ChevronDown, ChevronRight, FileText, ArrowLeftRight, Warehouse as WarehouseIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 解质押信息（汇银供应链金融后台）
 * 赎回记录 + 对应仓单解锁明细（项目目录/效期/数量）+ 双指令执行状态（仓库解锁 + 平台代币状态更新）
 */
export default function ScfRedemptionsPage() {
  useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);

  const records = useMemo(() => {
    if (!mounted) return [];
    return getAllReceiptsWithState()
      .filter(({ state }) => state.redemptionHistory.length > 0)
      .flatMap(({ receipt, state }) =>
        state.redemptionHistory.map((r) => ({ receipt, redemption: r })),
      )
      .sort((a, b) => new Date(b.redemption.redeemedAt).getTime() - new Date(a.redemption.redeemedAt).getTime());
  }, [mounted]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Unlock className="h-6 w-6 text-blue-600" />
          解质押信息
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          赎回记录 · 对应仓单解锁明细（项目目录 / 效期 / 数量）· 双指令执行状态（解质押即释放货权）
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">解质押（赎回）记录（{records.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : records.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">暂无解质押记录——发行方在「汇银质押池」还款赎回后将在此显示</p>
          ) : (
            records.map(({ receipt, redemption }) => {
              const key = redemption.id;
              const isOpen = expanded === key;
              return (
                <div key={key} className="border border-gray-200 rounded-xl overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : key)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(isOpen ? null : key); }}
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900">{receipt.name}</span>
                          <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
                          <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">已解押（货权已释放）</Badge>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {new Date(redemption.redeemedAt).toLocaleString('zh-CN')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">解押代币</div>
                        <div className="font-bold text-gray-800">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">还款金额</div>
                        <div className="font-bold text-blue-700">{formatReceiptValue(redemption.repaidAmount)}</div>
                      </div>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100">
                      {/* 双指令状态 */}
                      <div className="px-4 py-3 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-gray-500 flex items-center gap-1">
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          双指令执行状态：
                        </span>
                        <Badge variant="outline" className="text-[11px] text-emerald-700 border-emerald-200">
                          <WarehouseIcon className="h-3 w-3 mr-1" />
                          指令① 仓库解锁 {redemption.instructionWarehouse === 'done' ? '✓' : '…'}
                        </Badge>
                        <Badge variant="outline" className="text-[11px] text-emerald-700 border-emerald-200">
                          指令② 平台更新代币状态 {redemption.instructionPlatform === 'done' ? '✓' : '…'}
                        </Badge>
                      </div>
                      {/* 解锁明细 */}
                      <div className="px-4 pb-4">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                          <FileText className="h-3.5 w-3.5" />
                          仓单解锁明细（按品类 × 数量解锁出库 · 占比映射代币）
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                                <th className="py-2 pr-4 font-medium">项目目录</th>
                                <th className="py-2 pr-4 font-medium">规格</th>
                                <th className="py-2 pr-4 font-medium">效期</th>
                                <th className="py-2 pr-4 font-medium text-right">解锁数量</th>
                                <th className="py-2 pr-4 font-medium text-right">本行占比</th>
                              </tr>
                            </thead>
                            <tbody>
                              {redemption.unlockedItems.map((item, i) => (
                                <tr key={i} className="border-b border-gray-50 last:border-0">
                                  <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.spec}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
                                  <td className="py-2.5 pr-4 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                  <td className="py-2.5 text-right text-emerald-700 font-medium">{item.valueShare.toFixed(4)}%</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="text-xs text-gray-500 pt-2 pb-1">
                            解押代币合计：<b className="text-blue-700">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</b>（占比 {redemption.redeemedValueShare.toFixed(4)}%，系统按品类价值占比自动计算）
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
