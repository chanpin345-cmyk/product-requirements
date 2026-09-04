'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 仿钱包原生连接器（V5.3）：深色双栏弹窗——左侧钱包网格（已安装/去安装）、右侧连接状态面板。
 * 点击「已安装」钱包 → 连接动画（1.2s）→ 回调所选钱包名；「去安装」仅 toast 提示（演示不跳转）。
 * WalletConnect 以独立卡片置于网格底部（无深色图标，用字标）。
 */

/** 钱包清单：installed=true 显示绿点「已安装」，false 显示「去安装」（点击仅提示） */
const WALLETS: { name: string; emoji: string; installed: boolean }[] = [
  { name: 'MetaMask', emoji: '🦊', installed: true },
  { name: 'Trust Wallet', emoji: '🛡️', installed: false },
  { name: 'OKX Wallet', emoji: '🟧', installed: false },
  { name: 'Binance Wallet', emoji: '🟡', installed: true },
];

export function WalletPicker({
  onConnected,
  title = '选择钱包',
}: {
  /** 连接成功回调（钱包名，如 MetaMask / WalletConnect） */
  onConnected: (wallet: string) => void;
  title?: string;
}) {
  const [connecting, setConnecting] = useState<string | null>(null);

  // 连接动画计时（1.2s 后回调；组件卸载/重新选择时清理）
  useEffect(() => {
    if (!connecting) return;
    const timer = setTimeout(() => {
      const wallet = connecting;
      setConnecting(null);
      onConnected(wallet);
    }, 1200);
    return () => clearTimeout(timer);
  }, [connecting, onConnected]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 rounded-xl overflow-hidden border border-slate-700 bg-[#16181d] text-white min-h-[300px]">
      {/* 左栏：钱包网格 */}
      <div className="p-5 sm:border-r border-slate-700/60">
        <p className="text-center text-sm font-semibold mb-5">{title}</p>
        <div className="grid grid-cols-3 gap-4">
          {WALLETS.map((w) => (
            <button
              key={w.name}
              type="button"
              disabled={connecting !== null}
              onClick={() => {
                if (!w.installed) {
                  toast.warning(`请先安装 ${w.name}`, { description: '演示环境：安装后即可连接' });
                  return;
                }
                setConnecting(w.name);
              }}
              className="flex flex-col items-center gap-1.5 rounded-xl p-3 transition-colors hover:bg-slate-700/40 disabled:opacity-60"
            >
              <span className="relative">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-700/50 text-2xl">{w.emoji}</span>
                {w.installed && <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-[#16181d]" />}
              </span>
              <span className="text-xs font-medium leading-tight text-center">{w.name}</span>
              <span className={cn('text-[10px]', w.installed ? 'text-emerald-400' : 'text-sky-400')}>
                {w.installed ? '已安装' : '去安装'}
              </span>
            </button>
          ))}
        </div>
        {/* WalletConnect：独立卡片（业务口径保留） */}
        <button
          type="button"
          disabled={connecting !== null}
          onClick={() => setConnecting('WalletConnect')}
          className="mt-4 w-full flex items-center gap-3 rounded-xl border border-slate-700/60 p-3 transition-colors hover:bg-slate-700/40 disabled:opacity-60"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-blue-600 text-[10px] font-bold">WC</span>
          <span className="text-left">
            <span className="block text-xs font-medium">WalletConnect</span>
            <span className="block text-[10px] text-gray-400">扫码连接移动端钱包</span>
          </span>
        </button>
      </div>

      {/* 右栏：连接状态面板 */}
      <div className="hidden sm:flex flex-col items-center justify-center gap-3 p-6 text-center">
        {connecting ? (
          <>
            <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-slate-700/50 text-4xl">
              {WALLETS.find((w) => w.name === connecting)?.emoji ?? '🔗'}
            </span>
            <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            <p className="text-sm font-medium">正在连接钱包...</p>
            <p className="text-sm text-sky-400">{connecting}</p>
          </>
        ) : (
          <>
            <span className="text-4xl">🦊</span>
            <p className="text-sm text-gray-400 leading-relaxed">点击左侧钱包开始连接<br />已安装钱包右上角有绿点标识</p>
          </>
        )}
      </div>
    </div>
  );
}
