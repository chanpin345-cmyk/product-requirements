'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy } from 'lucide-react';

/**
 * 可一键复制的值（地址 / TxHash / 流水号等）
 * 完整展示等宽文本 + hover 复制按钮；点击复制到剪贴板并 toast 反馈。
 */
export function CopyableValue({
  value,
  display,
  label,
  className = '',
  nowrap = false,
}: {
  value: string;
  /** 展示文本（默认完整展示 value；截断展示时复制仍是完整值） */
  display?: string;
  /** toast 提示名（如「接收钱包地址」） */
  label?: string;
  className?: string;
  /** 单行不折行（弹窗内地址/凭证展示用）：true 时不换行，配合加宽后的弹窗单行完整展示 */
  nowrap?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(`已复制${label || '内容'}`, { description: value });
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // 回退：隐藏 textarea + execCommand（非安全上下文 / 无剪贴板权限时可用）
      try {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          setCopied(true);
          toast.success(`已复制${label || '内容'}`, { description: value });
          setTimeout(() => setCopied(false), 1600);
          return;
        }
      } catch { /* fallthrough */ }
      toast.error('复制失败，请手动选择复制');
    }
  };

  if (!value) return <span className="text-gray-400">—</span>;

  // 空值兜底（V7.2）：地址/凭证未产生时显示「—」，不显示复制按钮
  const isEmpty = !display && !value;

  return isEmpty ? (
    <span className={`inline-flex items-center min-w-0 ${className}`}>
      <span className="text-gray-300">—</span>
    </span>
  ) : (
    <span className={`inline-flex items-center gap-1.5 min-w-0 ${className}`}>
      <span className={`font-mono ${nowrap ? 'whitespace-nowrap overflow-x-auto' : 'break-all'}`}>{display ?? value}</span>
      <button
        type="button"
        onClick={handleCopy}
        title={`复制${label || ''}`}
        className="shrink-0 inline-flex items-center justify-center h-5 w-5 rounded text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
      >
        {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
      </button>
    </span>
  );
}
