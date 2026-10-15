'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Copy, Loader2, Send, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { getMpcWalletAccount, walletTransfer, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 转账 + 收款面板（共享组件 · V9.3 借鉴 BTCking 交互）：
 * mode=transfer：双入口卡（转到联系人/转到钱包地址）+ 表单（全部转账/粘贴按钮 + 联系人快选）；
 * mode=receive：收款地址全文 + 复制大按钮 + 二维码（种子伪 QR SVG，复用 2FA 设置页模式）。
 */
export function WalletTransferPanel({ account, mode = 'transfer', preselectSymbol }: {
  account: WalletAccountKind;
  mode?: 'transfer' | 'receive';
  /** 从资产详情「转账」按钮进入时预选的转出资产 */
  preselectSymbol?: string | null;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [assetSymbol, setAssetSymbol] = useState(preselectSymbol || 'HKDAP');
  const [toAddress, setToAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** 联系人快选区高亮（转到联系人入口触发） */
  const [contactsHighlight, setContactsHighlight] = useState(false);
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const contactsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (preselectSymbol) setAssetSymbol(preselectSymbol);
  }, [preselectSymbol]);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const handleTransfer = async () => {
    setError(null);
    if (!toAddress.trim()) { setError('请输入收款地址'); return; }
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) { setError('请输入有效的转账金额'); return; }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = walletTransfer(account, { toAddress, toLabel: resolveContactLabel(toAddress), symbol: assetSymbol, amount: amountNum, note });
      if (!result.success) { setError(result.message || '转账失败'); return; }
      toast.success(`转账成功 · TxHash ${result.account?.transfers[0]?.txHash.slice(0, 14)}…`);
      setToAddress('');
      setAmount('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  /** 联系人快选回显标签 */
  const resolveContactLabel = (addr: string) => {
    const hit = acct.contacts.find((c) => c.address === addr.trim());
    return hit?.name;
  };

  /** 全部转账：一键填当前选中资产余额 */
  const handleTransferAll = () => {
    const asset = acct.assets.find((a) => a.symbol === assetSymbol);
    if (asset && asset.balance > 0) setAmount(String(asset.balance));
  };

  /** 粘贴收款地址：读剪贴板（演示环境剪贴板权限受限时提示手动粘贴） */
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setToAddress(text.trim());
        toast.success('已粘贴剪贴板内容');
      } else {
        toast.warning('剪贴板为空，请手动输入地址');
      }
    } catch {
      toast.warning('剪贴板不可用，请手动输入地址');
    }
  };

  /** 转到联系人：滚动并高亮联系人快选区 */
  const handleGoContacts = () => {
    contactsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setContactsHighlight(true);
    setTimeout(() => setContactsHighlight(false), 2000);
  };

  /** 转到钱包地址：聚焦地址输入框 */
  const handleGoAddress = () => {
    addressInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    addressInputRef.current?.focus();
  };

  if (mode === 'receive') {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">收款</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
              <div className="text-xs text-gray-600">钱包地址</div>
              <div className="text-sm font-mono break-all text-gray-900">{acct.mpcAddress}</div>
              <Button
                className="w-full h-10 bg-emerald-500 hover:bg-emerald-600 text-white"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(acct.mpcAddress);
                    toast.success('地址已复制');
                  } catch {
                    toast.warning('复制失败，请手动复制');
                  }
                }}
              >
                <Copy className="h-4 w-4 mr-1.5" /> 复制地址
              </Button>
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="bg-white border border-gray-200 rounded-lg p-2">
                <WalletQrCode value={acct.mpcAddress} />
              </div>
              <p className="text-xs text-gray-500">扫码收款（演示环境二维码为样式示意）</p>
            </div>
            <p className="text-xs text-gray-400">演示环境：入账由质押链路自动触发（放款/解押返还）。</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">发起转账</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
          {/* 双入口卡（借鉴 BTCking 转账入口；V9.3 无扫码） */}
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <button
              type="button"
              className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-4 hover:border-amber-300 hover:bg-amber-100/70 transition-colors"
              onClick={handleGoContacts}
            >
              <div className="h-10 w-10 rounded-full bg-amber-400 text-white flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-gray-800">转到联系人</span>
            </button>
            <button
              type="button"
              className="flex flex-col items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 p-4 hover:border-sky-300 hover:bg-sky-100/70 transition-colors"
              onClick={handleGoAddress}
            >
              <div className="h-10 w-10 rounded-full bg-sky-400 text-white flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-gray-800">转到钱包地址</span>
            </button>
          </div>
          {/* 转出资产 chips */}
          <div className="space-y-1.5">
            <Label>转出资产</Label>
            <div className="flex flex-wrap gap-1.5">
              {acct.assets.map((a) => (
                <button
                  key={a.symbol}
                  type="button"
                  className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${assetSymbol === a.symbol ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-gray-200 text-gray-600 hover:border-emerald-300'}`}
                  onClick={() => setAssetSymbol(a.symbol)}
                >
                  {a.symbol} · {a.balance.toLocaleString()}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-400">转出资产（余额实时显示，转账成功即扣减）</p>
          </div>
          <div className="space-y-1.5">
            <Label>收款地址 <span className="text-red-500">*</span></Label>
            <div className="flex gap-2">
              <Input ref={addressInputRef} value={toAddress} onChange={(e) => setToAddress(e.target.value)} placeholder="0x…" className="font-mono" />
              <Button variant="outline" className="h-9 px-3 text-xs shrink-0" onClick={handlePaste}>粘贴</Button>
            </div>
            {acct.contacts.length > 0 && (
              <div ref={contactsRef} className={`flex flex-wrap items-center gap-1.5 rounded-md p-1.5 -m-1.5 transition-colors ${contactsHighlight ? 'bg-amber-50 ring-1 ring-amber-200' : ''}`}>
                <span className="text-[11px] text-gray-400">联系人快选：</span>
                {acct.contacts.map((c) => (
                  <button key={c.id} type="button" className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 hover:bg-amber-100 text-gray-600" onClick={() => setToAddress(c.address)}>
                    {c.name}
                    {c.system && <Badge className="ml-1 bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[9px] px-1 py-0">默认</Badge>}
                  </button>
                ))}
                <ArrowRight className="h-3 w-3 text-gray-300" />
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>转账金额 <span className="text-red-500">*</span></Label>
              <button type="button" className="text-xs text-sky-600 hover:text-sky-700 font-medium" onClick={handleTransferAll}>全部转账</button>
            </div>
            <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
          </div>
          <div className="space-y-1.5">
            <Label>备注（选填）</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="备注（选填）" />
          </div>
          <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleTransfer} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
            确认转账
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

/** 种子伪 QR SVG（模式照 two-factor-auth-settings.tsx，seed=mpcAddress） */
function WalletQrCode({ value }: { value: string }) {
  const qrPattern = useMemo(() => {
    const size = 25;
    const pattern: boolean[][] = [];
    let seed = 0;
    for (let i = 0; i < value.length; i++) {
      seed += value.charCodeAt(i) * (i + 1);
    }
    for (let i = 0; i < size; i++) {
      pattern[i] = [];
      for (let j = 0; j < size; j++) {
        const isFinder = (i < 7 && j < 7) || (i < 7 && j >= size - 7) || (i >= size - 7 && j < 7);
        const isAlign = i >= size - 9 && i <= size - 3 && j >= size - 9 && j <= size - 3;
        if (isFinder) {
          pattern[i][j] = (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4));
          continue;
        }
        if (isAlign) {
          pattern[i][j] = (i === size - 9 || i === size - 3 || j === size - 9 || j === size - 3) || (i === size - 6 && j === size - 6);
          continue;
        }
        pattern[i][j] = ((seed + i * 31 + j * 17) % 7) < 3;
        seed = (seed * 31 + i * 7 + j * 13) % 100000;
      }
    }
    return pattern;
  }, [value]);

  return (
    <svg viewBox="0 0 200 200" className="w-40 h-40">
      <rect width="200" fill="white" />
      {qrPattern.map((row, i) =>
        row.map((cell, j) =>
          cell ? (
            <rect
              key={`${i}-${j}`}
              x={j * (200 / 25) + 8}
              y={i * (200 / 25) + 8}
              width={200 / 25 - 0.5}
              height={200 / 25 - 0.5}
              fill="#111827"
              rx="0.5"
            />
          ) : null
        )
      )}
    </svg>
  );
}
