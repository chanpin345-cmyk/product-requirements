'use client';

import type { AdminTrendPoint } from '@/lib/admin-ops';

/**
 * 近 30 天授信申请趋势 · 纯 CSS 柱状图（V9.132）
 * 不用 recharts（依赖虽在但全项目零使用零验证）——30 根柱子的场景手写 CSS 更稳：
 * hydration 安全、空态自然、原生 title tooltip 零成本。后续要多系列/十字线再迁 ui/chart.tsx。
 */
export function CreditTrendChart({ points }: { points: AdminTrendPoint[] }) {
  const maxCount = Math.max(...points.map((p) => p.count), 0);

  if (maxCount === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-sm text-gray-400">
        暂无授信申请数据——商户在发行方门户提交授信申请后此处实时更新
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-end gap-[3px] h-40">
        {points.map((p) => (
          <div
            key={p.date}
            className="flex-1 min-w-0 flex flex-col items-center justify-end group"
            title={`${p.label}：${p.count} 笔申请`}
          >
            <div
              className="w-full rounded-t bg-violet-500/80 group-hover:bg-violet-600 transition-colors"
              style={{ height: `${Math.max((p.count / maxCount) * 100, 2)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px]">
        {points.map((p, i) => (
          <div key={p.date} className="flex-1 min-w-0 text-center">
            {i % 5 === 4 || i === 0 ? (
              <span className="text-[10px] text-gray-400">{p.label}</span>
            ) : (
              <span className="text-[10px]">&nbsp;</span>
            )}
          </div>
        ))}
        {/* 末位标签 */}
        <div className="flex-1 min-w-0 text-center shrink-0">
          <span className="text-[10px] text-gray-400">今天</span>
        </div>
      </div>
    </div>
  );
}
