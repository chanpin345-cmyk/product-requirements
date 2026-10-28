'use client';

/**
 * 财务对账单预览弹窗（V9.54/V9.65）——「我的质押」标题栏「财务对账单」：
 * 三张对账表（仓单汇总/质押明细/解押明细）Tab 切换在线预览，弹窗底部可直接下载 Excel。
 * V9.65 口径：仅展示已完结款项（质押明细=已放款记录、解押明细=已解质押终态），在途/驳回不展示。
 * 行数据与 Excel 导出同源（buildPledgeStatementTables，src/lib/pledge-statement.ts）——预览即所见所得。
 */

import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  buildPledgeStatementTables, exportPledgeStatement,
  type PledgeStatementEntry, type StatementCell, type StatementTable,
} from '@/lib/pledge-statement';

interface PledgeStatementPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: PledgeStatementEntry[];
  operator?: { name?: string };
  /** 导出范围徽章文案（V9.56）：如「筛选结果 · 7 张仓单」/「全部 · 33 张仓单」——预览与导出同范围 */
  scopeLabel?: string;
}

/** 单元格渲染：数值列右对齐（与 Excel numFmt 口径一致的显示格式） */
function PreviewCell({ cell }: { cell: StatementCell }) {
  if (typeof cell === 'string') {
    return <td className="px-2 py-1.5 whitespace-nowrap text-xs text-gray-700 border-b border-gray-100">{cell}</td>;
  }
  const text = cell.numFmt === '#,##0.00'
    ? cell.value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : String(cell.value);
  return <td className="px-2 py-1.5 whitespace-nowrap text-xs text-gray-900 text-right border-b border-gray-100">{text}</td>;
}

/** 单表预览：表头 + 行数据（横向滚动，首列 sticky 便于对照行） */
function PreviewTable({ table }: { table: StatementTable }) {
  return (
    <div className="overflow-auto max-h-[52vh] rounded-lg border border-gray-200">
      <table className="w-full border-collapse">
        <thead className="sticky top-0 z-10">
          <tr className="bg-gray-50">
            {table.headers.map((h, i) => (
              <th key={i} className="px-2 py-2 text-left text-[11px] font-semibold text-gray-600 border-b border-gray-200 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, ri) => (
            <tr key={ri} className={ri % 2 === 1 ? 'bg-gray-50/50' : ''}>
              {row.map((cell, ci) => <PreviewCell key={ci} cell={cell} />)}
            </tr>
          ))}
          {table.rows.length === 0 && (
            <tr><td colSpan={table.headers.length} className="px-2 py-8 text-center text-xs text-gray-400">本表暂无记录</td></tr>
          )}
          {/* V9.56 合计行：加粗 + 顶部边框（与 Excel 导出同源渲染） */}
          {table.totalRow && table.rows.length > 0 && (
            <tr className="bg-gray-50">
              {table.totalRow.map((cell, ci) => {
                const isNum = typeof cell === 'object';
                const text = isNum
                  ? (cell.numFmt === '#,##0.00'
                    ? cell.value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : String(cell.value))
                  : cell;
                return (
                  <td key={ci} className={`px-2 py-2 whitespace-nowrap text-xs font-bold text-gray-900 border-t-2 border-gray-300 ${isNum ? 'text-right' : ''}`}>{text}</td>
                );
              })}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function PledgeStatementPreviewDialog({ open, onOpenChange, entries, operator, scopeLabel }: PledgeStatementPreviewDialogProps) {
  const [activeKey, setActiveKey] = useState('summary');
  const [exporting, setExporting] = useState(false);
  // V9.66 导出期间：空 = 全部历史；预设本月/上月 + 自定义起止
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const now = useMemo(() => new Date(), [open]); // 打开时的时间快照（与导出缺省口径一致）

  const dateRange = useMemo(
    () => (periodFrom || periodTo ? { from: periodFrom, to: periodTo } : undefined),
    [periodFrom, periodTo],
  );

  const applyPeriodPreset = (preset: 'all' | 'thisMonth' | 'lastMonth') => {
    if (preset === 'all') {
      setPeriodFrom('');
      setPeriodTo('');
      return;
    }
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth();
    if (preset === 'thisMonth') {
      setPeriodFrom(`${y}-${String(m + 1).padStart(2, '0')}-01`);
      setPeriodTo(`${y}-${String(m + 1).padStart(2, '0')}-${new Date(y, m + 1, 0).getDate()}`);
    } else {
      const lm = m === 0 ? 11 : m - 1;
      const ly = m === 0 ? y - 1 : y;
      setPeriodFrom(`${ly}-${String(lm + 1).padStart(2, '0')}-01`);
      setPeriodTo(`${ly}-${String(lm + 1).padStart(2, '0')}-${new Date(ly, lm + 1, 0).getDate()}`);
    }
  };

  const periodActive = !!(periodFrom || periodTo);
  const periodLabel = periodActive ? `期间 ${periodFrom || '起始'} ~ ${periodTo || '今日'}` : '全部历史';

  const tables = useMemo(
    () => (open && entries.length > 0 ? buildPledgeStatementTables(entries, now, dateRange) : []),
    [open, entries, now, dateRange],
  );
  const active = tables.find((t) => t.key === activeKey) ?? tables[0];

  const handleDownload = async () => {
    setExporting(true);
    try {
      const result = await exportPledgeStatement(entries, operator, undefined, dateRange);
      toast.success('财务对账单已下载', {
        description: `${result.fileName}（${result.receiptCount} 张仓单 · ${result.pledgeCount} 笔质押 · ${result.redemptionCount} 笔解押${result.overdueCount > 0 ? ` · ${result.overdueCount} 笔逾期处置` : ''} · ${periodLabel}）`,
      });
    } catch (e) {
      toast.error('对账单生成失败', { description: e instanceof Error ? e.message : '请稍后重试' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-6xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            财务对账单
            {/* V9.56 导出范围徽章：预览与下载同范围 */}
            {scopeLabel && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">{scopeLabel}</span>
            )}
          </DialogTitle>
        </DialogHeader>

        {tables.length === 0 ? (
          <div className="py-12 text-center text-sm text-gray-400">当前筛选范围内没有可查看的仓单</div>
        ) : (
          <div className="space-y-3">
            {/* V9.66 导出期间：预设 + 自定义起止（完结时间锚定：质押=放款时间 / 解押=解质押完成时间） */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-gray-500">导出期间</span>
              {([['all', '全部历史'], ['thisMonth', '本月'], ['lastMonth', '上月']] as const).map(([preset, label]) => {
                const isPresetActive = preset === 'all' ? !periodActive : false;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPeriodPreset(preset)}
                    className={`px-2.5 py-1 rounded-full text-xs transition-colors ${
                      (preset === 'all' && !periodActive) ? 'bg-emerald-600 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={periodFrom}
                  onChange={(e) => setPeriodFrom(e.target.value)}
                  className="h-7 rounded-md border border-gray-300 px-2 text-xs text-gray-700"
                />
                <span className="text-xs text-gray-400">至</span>
                <input
                  type="date"
                  value={periodTo}
                  onChange={(e) => setPeriodTo(e.target.value)}
                  className="h-7 rounded-md border border-gray-300 px-2 text-xs text-gray-700"
                />
                {(periodFrom || periodTo) && (
                  <button
                    type="button"
                    onClick={() => { setPeriodFrom(''); setPeriodTo(''); }}
                    className="text-xs text-gray-400 hover:text-gray-600 underline underline-offset-2"
                  >
                    清除
                  </button>
                )}
              </div>
              {periodActive && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium">{periodLabel}</span>
              )}
            </div>
            {/* 三表 Tab */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {tables.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveKey(t.key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors ${
                    t.key === active?.key ? 'bg-emerald-600 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t.title}
                  <span className={`text-[10px] ${t.key === active?.key ? 'text-white/70' : 'text-gray-400'}`}>{t.rows.length}</span>
                </button>
              ))}
            </div>
            {active && <PreviewTable table={active} />}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭</Button>
          {tables.length > 0 && (
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleDownload} disabled={exporting}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />}
              下载 Excel
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
