'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, Check, CheckCircle2, Circle, Clock, Copy, Gem,
  Layers, Loader2, Radio, ShieldCheck, Signature, Timer, Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { ExplorerLink } from '@/components/warehouse/explorer-link';
import { formatWalletAmount, getWalletChain } from '@/lib/mpc-wallet';
import {
  computeTransferProgress, fastForwardTransfer, getPendingTransfer,
  TRANSFER_BIZ_LABELS, type PendingTransfer, type TransferProgress,
} from '@/lib/wallet-transfer-progress';

/**
 * 转账详情页（V9.24）
 *
 * 所有需要邮箱验证码 + 支付密码的转账动作（钱包内转账、汇银放款、商户还款）在凭据校验通过后
 * 不再直接 toast 收尾，而是跳转到本页——转账并非即时完成，本页按真实时间轴呈现：
 * 已签名 → 已广播 → 进入内存池 → 打包出块 → 确认中 → 链上成功，
 * 并展示完整链上信息（TxHash / 区块高度 / Gas / Nonce / 节点广播 / 合约地址）。
 * 与仓单关联的转账（放款、还款、入池）额外展示仓单与商品明细。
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

  const chain = getWalletChain(pending.chainId);
  const { warehouse } = pending;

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
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="text-xs text-gray-500">{TRANSFER_BIZ_LABELS[pending.bizType]} · 提交于 {new Date(pending.createdAt).toLocaleString('zh-CN')}</div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-gray-900 tabular-nums">{formatWalletAmount(pending.amount)}</span>
                  <span className="text-lg font-semibold text-gray-700">{pending.symbol}</span>
                </div>
                <div className="text-xs text-gray-500 mt-1.5">{pending.bizLabel}</div>
              </div>
              <div className="shrink-0">
                {progress.success ? (
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-sm px-3 py-1.5">
                    <CheckCircle2 className="h-4 w-4 mr-1" /> 链上成功
                  </Badge>
                ) : (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 text-sm px-3 py-1.5">
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" /> {progress.stageLabel}
                  </Badge>
                )}
              </div>
            </div>

            {/* 进度条 */}
            <div className="mt-5">
              <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-1000 ease-linear ${progress.success ? 'bg-emerald-500' : 'bg-amber-500'}`}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-gray-500">
                  {progress.success
                    ? `已完成 ${progress.confirmations}/${progress.requiredConfirmations} 个区块确认`
                    : progress.mined
                      ? `已出块 · 区块确认 ${progress.confirmations}/${progress.requiredConfirmations}`
                      : `交易广播中，预计 ${Math.ceil(progress.etaMs / 1000)} 秒内出块`}
                </span>
                {!progress.success && (
                  <button
                    type="button"
                    onClick={() => {
                      const updated = fastForwardTransfer(pending.id);
                      if (updated) {
                        setPending({ ...updated });
                        setNowMs(Date.now());
                      }
                    }}
                    className="text-sky-600 hover:text-sky-700 hover:underline underline-offset-2"
                  >
                    跳过等待
                  </button>
                )}
              </div>
            </div>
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
            <ol className="space-y-0">
              {progress.stages.map((s, i) => (
                <li key={s.key} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className={`flex h-6 w-6 items-center justify-center rounded-full shrink-0 ${
                      s.done && s.key !== 'success' ? 'bg-emerald-600 text-white'
                        : s.key === 'success' && s.done ? 'bg-emerald-600 text-white'
                          : s.active ? 'bg-amber-500 text-white'
                            : 'bg-gray-100 text-gray-400'
                    }`}>
                      {s.done && !s.active ? <Check className="h-3.5 w-3.5" />
                        : s.active ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <Circle className="h-2.5 w-2.5" />}
                    </div>
                    {i < progress.stages.length - 1 && (
                      <div className={`w-px flex-1 min-h-6 ${progress.stages[i + 1].done ? 'bg-emerald-200' : 'bg-gray-200'}`} />
                    )}
                  </div>
                  <div className={`pb-4 flex-1 min-w-0 ${i === progress.stages.length - 1 ? 'pb-0' : ''}`}>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-sm font-medium ${s.done ? 'text-gray-900' : 'text-gray-400'}`}>{s.label}</span>
                      {s.active && !s.done && <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 text-[10px]">进行中</Badge>}
                      {s.done && (
                        <span className="text-[11px] text-gray-400 font-mono">{new Date(s.at).toLocaleTimeString('zh-CN', { hour12: false })}</span>
                      )}
                    </div>
                    <div className={`text-xs mt-0.5 ${s.done ? 'text-gray-500' : 'text-gray-300'}`}>{s.desc}</div>
                    {/* 出块节点：出块阶段展示区块高度 */}
                    {s.key === 'mined' && s.done && (
                      <div className="text-[11px] text-gray-500 mt-1 font-mono">区块高度 #{progress.blockNumber.toLocaleString('en-US')}</div>
                    )}
                    {/* 确认中：确认数进度 */}
                    {s.key === 'confirming' && s.done && (
                      <div className="text-[11px] text-gray-500 mt-1">
                        {progress.success
                          ? `${progress.requiredConfirmations}/${progress.requiredConfirmations} 确认 · 交易最终性达成`
                          : `${progress.confirmations}/${progress.requiredConfirmations} 确认`}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>

            {/* 节点广播明细 */}
            {progress.nodes.length > 0 && (
              <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50/70 p-3">
                <div className="text-[11px] font-medium text-gray-500 mb-2 flex items-center gap-1.5">
                  <Radio className="h-3 w-3" /> 节点广播回执
                </div>
                <div className="space-y-1.5">
                  {progress.nodes.map((n) => (
                    <div key={n.name} className="flex items-center justify-between text-xs">
                      <span className={n.ok ? 'text-gray-700' : 'text-gray-400'}>{n.name}</span>
                      <span className="flex items-center gap-1.5">
                        <span className="text-[11px] text-gray-400 font-mono">{new Date(n.at).toLocaleTimeString('zh-CN', { hour12: false })}</span>
                        {n.ok
                          ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          : <Loader2 className="h-3.5 w-3.5 text-gray-300 animate-spin" />}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 链上信息 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-emerald-700" /> 链上信息
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <Row label="交易哈希 TxHash">
              {progress.mined
                ? <ExplorerLink chain={pending.chainId} kind="tx" value={pending.txHash} label="交易哈希" className="justify-end text-right" />
                : <span className="font-mono text-xs text-gray-500 break-all text-right">{pending.txHash}<span className="text-gray-400">（出块后可查）</span></span>}
            </Row>
            <Row label="状态">
              {progress.mined
                ? <span className="text-xs"><span className="text-emerald-700 font-medium">已打包</span> · 区块 <span className="font-mono">#{progress.blockNumber.toLocaleString('en-US')}</span> · {new Date(progress.blockTimestamp).toLocaleString('zh-CN')}</span>
                : <span className="text-xs text-amber-700">等待出块</span>}
            </Row>
            <Row label="区块确认数">
              <span className="text-xs font-mono">{progress.confirmations} / {progress.requiredConfirmations}</span>
            </Row>
            <Row label="目标链">
              <span className="text-xs"><Badge variant="outline" className="text-[10px] mr-1">{chain.badge}</Badge>{chain.name}</span>
            </Row>
            <Row label="付款地址">
              <CopyableValue value={pending.fromAddress} label="付款地址" className="justify-end text-right text-xs" nowrap />
            </Row>
            <Row label="收款地址">
              <CopyableValue value={pending.toAddress} label="收款地址" className="justify-end text-right text-xs" nowrap />
            </Row>
            {pending.contractAddress && (
              <Row label="代币合约">
                <ExplorerLink chain={pending.chainId} kind="token" value={pending.contractAddress} label="代币合约地址" className="justify-end text-right" />
              </Row>
            )}
            <Row label="Nonce">
              <span className="font-mono text-xs">{progress.nonce}</span>
            </Row>
            <Row label="Gas 限额 / 已用">
              <span className="font-mono text-xs">{progress.gasLimit.toLocaleString('en-US')} / {progress.gasUsed.toLocaleString('en-US')}</span>
            </Row>
            <Row label="有效 Gas 价格">
              <span className="font-mono text-xs">{progress.effectiveGasPrice} Gwei</span>
            </Row>
            <Row label="累计 Gas 费用">
              <span className="font-mono text-xs">
                {formatWalletAmount(progress.cumulativeGasCost)} {pending.symbol}
                <span className="text-gray-400 font-sans ml-1">（{pending.gasSponsor === 'sponsored' ? '对方代付' : '本钱包支付'}）</span>
              </span>
            </Row>
          </CardContent>
        </Card>

        {/* 转账要素 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-1.5">
              <Wallet className="h-4 w-4 text-emerald-700" /> 转账信息
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <Row label="付款方"><span className="font-medium text-xs">{pending.fromLabel}</span></Row>
            <Row label="收款方"><span className="font-medium text-xs">{pending.toLabel}</span></Row>
            <Row label="转账金额"><span className="font-medium">{pending.symbol} {formatWalletAmount(pending.amount)}</span></Row>
            <Row label="Gas 费"><span className="font-mono text-xs">{formatWalletAmount(pending.gasFee)} {pending.symbol}</span></Row>
            <Row label="合计扣减"><span className="font-medium">{pending.symbol} {formatWalletAmount(pending.gasSponsor === 'sponsored' ? pending.amount : pending.amount + pending.gasFee)}</span></Row>
            <Row label="业务类型"><span className="text-xs">{TRANSFER_BIZ_LABELS[pending.bizType]}</span></Row>
            {pending.note && <Row label="备注"><span className="text-xs text-right">{pending.note}</span></Row>}
            <Row label="安全验证">
              <span className="text-xs text-emerald-700 inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> 邮箱验证码 + 支付密码 已通过</span>
            </Row>
          </CardContent>
        </Card>

        {/* 仓单信息（与仓单关联的转账） */}
        {warehouse && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-1.5">
                <Gem className="h-4 w-4 text-emerald-700" /> 关联仓单信息
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <Row label="仓单号"><span className="font-mono font-medium text-sm">{warehouse.receiptNo}</span></Row>
              {warehouse.receiptName && <Row label="仓单名称"><span className="text-xs">{warehouse.receiptName}</span></Row>}
              {warehouse.ownerCompany && <Row label="归属商家"><span className="text-xs">{warehouse.ownerCompany}</span></Row>}
              {warehouse.location && <Row label="存放仓库"><span className="text-xs">{warehouse.location}</span></Row>}
              {warehouse.pledgeStatusLabel && <Row label="仓单状态"><Badge variant="outline" className="text-[11px]">{warehouse.pledgeStatusLabel}</Badge></Row>}
              {warehouse.tokenAmount !== undefined && (
                <Row label="涉及代币">
                  <span className="font-medium">{formatWalletAmount(warehouse.tokenAmount)} 个{warehouse.tokenSymbol ? `（${warehouse.tokenSymbol}）` : ''}{warehouse.valueShare !== undefined ? ` · 占比 ${warehouse.valueShare.toFixed(4)}%` : ''}</span>
                </Row>
              )}
              {warehouse.approvedAmount !== undefined && <Row label="核定金额"><span className="font-medium text-emerald-700">USDC {formatWalletAmount(warehouse.approvedAmount)}</span></Row>}
              {warehouse.annualRate !== undefined && <Row label="年化利率"><span className="font-medium">{warehouse.annualRate}%</span></Row>}
              {warehouse.loanTermDays !== undefined && <Row label="借款周期"><span className="font-medium">{warehouse.loanTermDays} 天</span></Row>}
              {warehouse.latestRepayDate && <Row label="最晚还款日期"><span className="font-medium">{warehouse.latestRepayDate}</span></Row>}
              {warehouse.contractNo && <Row label="合同编号"><span className="font-mono text-xs">{warehouse.contractNo}</span></Row>}
              {warehouse.loanNo && <Row label="业务单号"><span className="font-mono text-xs">{warehouse.loanNo}</span></Row>}
              {warehouse.items && warehouse.items.length > 0 && (
                <div className="pt-1">
                  <div className="text-xs font-medium text-gray-500 mb-1.5">商品明细（{warehouse.items.length} 项）</div>
                  <div className="rounded-lg border border-gray-200 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100 text-left text-gray-400">
                          <th className="px-3 py-2 font-medium">项目目录</th>
                          <th className="px-3 py-2 font-medium">批次</th>
                          <th className="px-3 py-2 font-medium">效期</th>
                          <th className="px-3 py-2 font-medium text-right">数量</th>
                        </tr>
                      </thead>
                      <tbody>
                        {warehouse.items.map((item, i) => (
                          <tr key={`${item.itemName}-${i}`} className="border-b border-gray-50 last:border-0">
                            <td className="px-3 py-2 text-gray-800">{item.itemName}</td>
                            <td className="px-3 py-2 text-gray-500 font-mono">{item.batchNo || '—'}</td>
                            <td className="px-3 py-2 text-gray-500">{item.expiryDate || '—'}</td>
                            <td className="px-3 py-2 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* 链上完成后的业务后续 */}
        {pending.followUp && (
          <Card>
            <CardContent className="pt-5 pb-4">
              <div className={`rounded-lg border p-3 text-sm flex items-start gap-2.5 ${progress.success ? 'border-emerald-200 bg-emerald-50/70' : 'border-gray-200 bg-gray-50'}`}>
                <Signature className={`h-4 w-4 mt-0.5 shrink-0 ${progress.success ? 'text-emerald-600' : 'text-gray-400'}`} />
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

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-gray-500 shrink-0 text-sm">{label}</span>
      <span className="min-w-0 text-right">{children}</span>
    </div>
  );
}
