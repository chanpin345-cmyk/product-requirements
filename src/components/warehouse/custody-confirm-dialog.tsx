'use client';

import type { ReactNode } from 'react';
import { Loader2, Building2 } from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CUSTODY_SYSTEM_NAME } from '@/lib/pledge-pool-config';

/**
 * 托管系统统一「确认指令」弹窗（V8.0/V8.1）：
 * 页面只发起指令确认（展示指令摘要 + 确认按钮），链上动作（转账/销毁）由 RWA 代币托管钱包系统执行——
 * 用户无需连接插件钱包 / WalletConnect。转币入池/代币释放/代币销毁弹窗复用同一形态。
 */
export function CustodyConfirmDialog({ open, onClose, title, description, summary, confirmLabel, executing, onConfirm }: {
  open: boolean;
  onClose: () => void;
  /** 弹窗标题（如「托管系统执行确认 · 转币入池」） */
  title: string;
  description: string;
  /** 指令摘要区（方向/数量/地址/仓单等，可含输入控件） */
  summary: ReactNode;
  /** 确认按钮文案（默认「确认指令 · 由托管系统执行」） */
  confirmLabel?: string;
  executing: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-w-[calc(100%-2rem)] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-emerald-700" /> {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {summary}
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 space-y-1">
            <p><b>执行方式</b>：确认后链上动作（转账 / 销毁）由 {CUSTODY_SYSTEM_NAME} 统一执行——无需连接插件钱包 / WalletConnect，执行后生成 TxHash 并全量留痕。</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={executing}>取消</Button>
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={onConfirm} disabled={executing}>
            {executing ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> 正在交由托管系统执行…</> : (confirmLabel || '确认指令 · 由托管系统执行')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
