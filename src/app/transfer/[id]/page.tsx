'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, Copy, Gem, Layers, Loader2, Radio, ShieldCheck, Timer, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DetailRow } from '@/components/wallet/transfer-detail-sections';
import {
  computeTransferProgress, fastForwardTransfer, getPendingTransfer,
  TRANSFER_BIZ_LABELS, type PendingTransfer, type TransferProgress,
} from '@/lib/wallet-transfer-progress';
import {
  TransferBizSection, TransferDetailHeader, TransferOnChainSection,
  TransferStageTimeline, TransferWarehouseSection,
  type TransferOnChainFields,
} from '@/components/wallet/transfer-detail-sections';

/**
 * 转账详情页（V9.24）
 *
 * 所有需要邮箱验证码 + 身份验证器验证码的转账动作（钱包内转账、金融机构放款、商户还款）在凭据校验通过后
 * 不再直接 toast 收尾，而是跳转到本页——转账并非即时完成，本页按真实时间轴呈现：
 * 已签名 → 已广播 → 进入内存池 → 打包出块 → 确认中 → 链上成功，
 * 并展示完整链上信息（TxHash / 区块高度 / Gas / Nonce / 节点广播 / 合约地址）。
 * 与仓单关联的转账（放款、还款、入池）额外展示仓单与商品明细。
 *
 * V9.26：区块结构与钱包「记录详情」弹窗共用 transfer-detail-sections 组件。
 */
export default function TransferDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id || '';
  const [mounted, setMounted] = useState(false);
  const [pending, setPending] = useState<PendingTransfer | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setMounted(true);
    setPending(getPendingTransfer(id));
  }, [id]);

  // 进度推进：未成功前每秒重算一次时间轴
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  const progress = useMemo<TransferProgress | null>(
    () => (pending ? computeTransferProgress(pending, nowMs) : null),
    [pending, nowMs],
  );

  if (!mounted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!pending || !progress) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="py-10 text-center space-y-3">
            <Clock className="h-9 w-9 text-gray-300 mx-auto" />
            <p className="text-sm text-gray-600">未找到该笔转账记录</p>
            <p className="text-xs text-gray-400">记录可能已被清理，或链接来自其他演示会话</p>
            <Button variant="outline" size="sm" onClick={() => window.history.back()}>返回上一页</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const fields: TransferOnChainFields = {
    txHash: pending.txHash,
    chainId: pending.chainId,
    fromAddress: pending.fromAddress,
    fromLabel: pending.fromLabel,
    toAddress: pending.toAddress,
    toLabel: pending.toLabel,
    symbol: pending.symbol,
    amount: pending.amount,
    gasFee: pending.gasFee,
    gasSponsor: pending.gasSponsor,
    serviceFee: pending.serviceFee,
    serviceFeeNote: pending.serviceFeeNote,
    accountFee: pending.accountFee,
    contractAddress: pending.contractAddress,
    note: pending.note,
    bizLabel: TRANSFER_BIZ_LABELS[pending.bizType],
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-4xl px-4 py-6 space-y-4">
        <Link
          href={pending.backHref}
          className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-emerald-700 transition-colors w-fit"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {pending.backLabel}
        </Link>

        {/* 头部：金额 + 当前阶段 */}
        <Card>
          <CardContent className="pt-6 pb-5">
            <TransferDetailHeader
              amount={pending.amount}
              symbol={pending.symbol}
              bizLabel={pending.bizLabel}
              createdAt={pending.createdAt}
              progress={progress}
            />
            {!progress.success && (
              <div className="mt-2 text-right">
                <button
                  type="button"
                  onClick={() => {
                    const updated = fastForwardTransfer(pending.id);
                    if (updated) {
                      setPending({ ...updated });
                      setNowMs(Date.now());
                    }
                  }}
                  className="text-xs text-sky-600 hover:text-sky-700 hover:underline underline-offset-2"
                >
                  跳过等待
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 链上状态时间轴 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-1.5">
              <Radio className="h-4 w-4 text-emerald-700" /> 广播上链状态
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TransferStageTimeline progress={progress} />
          </CardContent>
        </Card>

        {/* 链上信息 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-emerald-700" /> 链上信息
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TransferOnChainSection progress={progress} fields={fields} />
          </CardContent>
        </Card>

        {/* 转账要素 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-emerald-700" /> 转账信息
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TransferBizSection fields={fields} />
            <div className="mt-2.5">
              <DetailRow label="安全验证">
                <span className="text-xs text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> 邮箱验证码 + 身份验证器验证码 已通过
                </span>
              </DetailRow>
            </div>
          </CardContent>
        </Card>

        {/* 仓单信息（与仓单关联的转账） */}
        {pending.warehouse && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-1.5">
                <Gem className="h-4 w-4 text-emerald-700" /> 关联仓单信息
              </CardTitle>
            </CardHeader>
            <CardContent>
              <TransferWarehouseSection warehouse={pending.warehouse} />
            </CardContent>
          </Card>
        )}

        {/* 链上完成后的业务后续 */}
        {pending.followUp && (
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className={`rounded-lg border p-3 text-sm flex items-start gap-2.5 ${progress.success ? 'border-emerald-200 bg-emerald-50/70' : 'border-gray-200 bg-gray-50'}`}>
                <div>
                  <div className={`text-xs font-medium ${progress.success ? 'text-emerald-800' : 'text-gray-500'}`}>
                    {progress.success ? '链上完成后' : '链上完成后将自动进入'}
                  </div>
                  <div className="text-xs text-gray-600 mt-0.5">{pending.followUp}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-wrap gap-2 justify-end pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(pending.txHash);
                toast.success('TxHash 已复制');
              } catch {
                toast.warning('复制失败，请手动选择复制');
              }
            }}
          >
            <Copy className="h-3.5 w-3.5 mr-1" /> 复制 TxHash
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            <Timer className="h-3.5 w-3.5 mr-1" /> 刷新进度
          </Button>
          <Button className="bg-emerald-600 hover:bg-emerald-700" size="sm" onClick={() => { window.location.href = pending.backHref; }}>
            <ArrowLeft className="h-3.5 w-3.5 mr-1" /> {pending.backLabel}
          </Button>
        </div>
      </main>
    </div>
  );
}
