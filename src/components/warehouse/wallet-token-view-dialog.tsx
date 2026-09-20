'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Wallet, Coins, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 「在钱包中查看」共享三态弹窗（V6.8 抽取）：
 * 选钱包签名验证 → 确认添加代币 → 钱包资产视图。
 * 全站同一交互形态（发行方工作台 / SCF 质押池钱包地址 / SCF 质押信息 / SCF 逾期待处置），
 * 差异部分（签名地址引导卡 / 资产视图附加块 / 底部说明）通过 props 注入。
 */
export interface WalletTokenViewTarget {
  /** 代币符号（如 WHR021） */
  symbol: string;
  /** 代币合约地址 */
  contract: string;
  /** 持有数量 */
  amount: number;
  /** 网络/链 */
  chain: string;
  /** 仓单号（V6.9 起以仓单号替代仓单名称展示） */
  receiptNo: string;
  /** 代币转移至接收地址的时间（V6.16 可选——签名前确认转账到账用） */
  transferredAt?: string;
}

interface WalletTokenViewDialogProps {
  /** null = 关闭（关闭时组件内部重置回第一步） */
  target: WalletTokenViewTarget | null;
  onClose: () => void;
  /** 第一步「连接签名」的引导卡（说明该用哪个钱包地址连接验证） */
  signHint?: React.ReactNode;
  /** 资产视图代币卡的数量标签（默认「持有代币」） */
  amountLabel?: string;
  /** 资产视图代币卡下方的附加内容（占用明细 / 状态说明等，可含底部说明块） */
  assetExtra?: React.ReactNode;
  /** 主题色：发行方 emerald / 汇银侧 indigo */
  theme?: 'emerald' | 'indigo';
}

const THEME = {
  emerald: {
    action: 'bg-emerald-600 hover:bg-emerald-700',
    info: 'border-emerald-200 bg-emerald-50',
    titleIcon: 'text-emerald-600',
    amount: 'text-emerald-700',
    avatar: 'bg-emerald-600',
    gradient: 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50',
  },
  indigo: {
    action: 'bg-indigo-600 hover:bg-indigo-700',
    info: 'border-indigo-200 bg-indigo-50',
    titleIcon: 'text-indigo-600',
    amount: 'text-indigo-700',
    avatar: 'bg-indigo-600',
    gradient: 'border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50',
  },
} as const;

export function WalletTokenViewDialog({
  target,
  onClose,
  signHint,
  amountLabel = '持有代币',
  assetExtra,
  theme = 'indigo',
}: WalletTokenViewDialogProps) {
  const [step, setStep] = useState<'select' | 'adding' | 'viewing'>('select');
  const [walletType, setWalletType] = useState('MetaMask');
  const [submitting, setSubmitting] = useState(false);

  const t = THEME[theme];
  const close = () => {
    onClose();
    setStep('select');
    setWalletType('MetaMask');
  };

  const handleSign = async () => {
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      setStep('adding');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAdd = () => {
    setStep('viewing');
    toast.success('代币已添加', { description: `${target?.symbol} 已添加到 ${walletType} 资产列表` });
  };

  return (
    <Dialog open={!!target} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="sm:max-w-2xl">
        {step === 'select' ? (
          <>
            <DialogHeader>
              <DialogTitle>在钱包中查看（连接钱包签名验证）</DialogTitle>
              <DialogDescription>
                连接插件钱包 / WalletConnect 并签名验证持有身份后，可将代币添加到钱包资产列表查看。
              </DialogDescription>
            </DialogHeader>
            {target && (
              <div className="space-y-4">
                <div className={`border rounded-lg p-3 flex justify-between items-start ${t.info}`}>
                  <div>
                    <div className="font-medium text-gray-900 text-sm font-mono">{target.receiptNo}</div>
                    <div className="text-xs text-gray-500 mt-0.5 font-mono">{target.symbol} · {target.chain}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-400">{amountLabel}</div>
                    <div className={`font-bold ${t.amount}`}>{formatTokenAmount(target.amount)} 个</div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>选择钱包</Label>
                  <Select value={walletType} onValueChange={setWalletType}>
                    <SelectTrigger className="w-full h-11"><SelectValue placeholder="连接钱包" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MetaMask">MetaMask 插件钱包</SelectItem>
                      <SelectItem value="WalletConnect">WalletConnect</SelectItem>
                      <SelectItem value="OKX Wallet">OKX Wallet</SelectItem>
                    </SelectContent>
                  </Select>
                  {signHint}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={close}>取消</Button>
              <Button className={t.action} onClick={handleSign} disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
                连接并签名验证
              </Button>
            </DialogFooter>
          </>
        ) : step === 'adding' ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">确认添加代币 <Coins className={`h-5 w-5 ${t.titleIcon}`} /></DialogTitle>
              <DialogDescription>{walletType} 请求将以下代币添加到你的钱包资产列表</DialogDescription>
            </DialogHeader>
            {target && (
              <div className="space-y-3">
                <div className="flex items-center gap-3 py-2 border-b border-gray-100">
                  <div className="h-9 w-9 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0"><Coins className="h-4 w-4 text-gray-500" /></div>
                  <span className="text-xl font-bold text-gray-900">{target.symbol}</span>
                </div>
                <div className="divide-y divide-gray-100">
                  <div className="flex items-center justify-between py-2.5"><span className="text-sm text-gray-700">网络</span><span className="text-sm text-gray-500">{target.chain}</span></div>
                  <div className="flex items-center justify-between py-2.5 gap-3"><span className="text-sm text-gray-700 shrink-0">合约地址</span><span className="text-xs text-gray-500 font-mono whitespace-nowrap overflow-x-auto text-right">{target.contract}</span></div>
                  <div className="flex items-center justify-between py-2.5"><span className="text-sm text-gray-700">精度</span><span className="text-sm text-gray-500">18</span></div>
                </div>
              </div>
            )}
            <DialogFooter className="sm:justify-between">
              <Button variant="outline" onClick={() => setStep('select')}>拒绝</Button>
              <Button className={t.action} onClick={handleConfirmAdd}>确认</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Wallet className={`h-5 w-5 ${t.titleIcon}`} />{walletType} · 钱包资产</DialogTitle>
              <DialogDescription>签名验证通过 · 代币资产如下</DialogDescription>
            </DialogHeader>
            {target && (
              <div className="space-y-3">
                <div className={`border rounded-xl p-4 ${t.gradient}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`h-10 w-10 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 ${t.avatar}`}>{target.symbol.slice(0, 4)}</div>
                      <div>
                        <div className="font-semibold text-gray-900 text-sm font-mono">{target.receiptNo} RWA 代币</div>
                        <div className="text-xs text-gray-500 font-mono">{target.symbol} · {target.chain}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-bold ${t.amount}`}>{formatTokenAmount(target.amount)} 个</div>
                      <div className="text-[11px] text-gray-400">{amountLabel}</div>
                    </div>
                  </div>
                </div>
                {assetExtra}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => { setStep('select'); }}>← 更换钱包</Button>
              <Button className={t.action} onClick={close}>完成</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
