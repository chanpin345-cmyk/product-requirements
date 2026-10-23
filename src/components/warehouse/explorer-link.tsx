'use client';

import { ExternalLink } from 'lucide-react';
import { getExplorerUrl } from '@/lib/custody-ledger';

/**
 * 区块浏览器跳转链接（V8.7）：展示哈希/地址 + 跳转按钮（新窗口打开区块浏览器详情页）。
 * kind: tx = 交易哈希 / token = Token 合约 / address = 钱包地址。默认截断 6+4，full 完整展示。
 */
export function ExplorerLink({ chain, kind, value, label, display, full = false, className = '' }: {
  chain?: string;
  kind: 'tx' | 'token' | 'address';
  /** 完整哈希 / 合约地址 / 钱包地址 */
  value: string;
  /** toast / title 提示名（如「TxHash」「Token 合约地址」） */
  label?: string;
  /** 展示文本（默认截断 6+4） */
  display?: string;
  /** V9.40：完整展示不截断（转账详情区块 TxHash / 代币合约用），自动换行 */
  full?: boolean;
  className?: string;
}) {
  if (!value) return <span className={`text-gray-300 text-xs ${className}`}>—</span>;
  const short = full ? value : display || (value.length > 14 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value);
  const url = getExplorerUrl(chain, kind, value);
  return (
    <span className={`inline-flex items-start gap-1 min-w-0 ${className}`}>
      <span className={`font-mono text-[11px] text-gray-600 ${full ? 'break-all text-right leading-relaxed' : 'whitespace-nowrap'}`} title={value}>{short}</span>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={`在区块浏览器查看${label || ''}`}
        className="shrink-0 inline-flex items-center justify-center h-5 w-5 rounded text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
      >
        <ExternalLink className="h-3 w-3" />
      </a>
    </span>
  );
}
