'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Loader2, Mail, Send, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getAccountManagementFeeDue, getHkdapReceiveAddress, getMpcWalletAccount, getTwoFaLockMessage, getTwoFaLockState, requestWalletVerificationCode, validateWalletVerificationCode, verifyWalletTwoFaCode, walletTransfer, WALLET_ACCOUNT_LABELS, type WalletAccountKind } from '@/lib/mpc-wallet';
import { calcMerchantServiceFee, getMerchantFeeQuota, FEE_SYMBOL, MERCHANT_SERVICE_FEE_RATE } from '@/lib/platform-fees';

/** V9.112 服务费率展示用（千二 → 0.2%） */
const MERCHANT_FEE_RATE_PCT = `${MERCHANT_SERVICE_FEE_RATE * 100}%`;

/** V9.111 仓单代币/债权凭证只读判定：WHR 与 DC- 前缀为链上存证资产，不可转出 */
function isReadOnlyTokenSymbol(symbol: string): boolean {
  return /^(WHR|DC-)/.test(symbol);
}
import { WalletLoginDialog } from '@/components/wallet/wallet-login-dialog';
import { isWalletLoggedIn } from '@/lib/wallet-auth-session';
import { WalletTwoFaLockNotice, useTwoFaLock } from '@/components/wallet/wallet-twofa-lock-notice';
import { getAllReceiptsWithState, PLEDGE_STATUS_LABELS } from '@/lib/warehouse-tokenization';
import { recordPendingTransfer, transferDetailHref } from '@/lib/wallet-transfer-progress';

/**
 * 转账 + 收款面板（共享组件 · V9.4）：
 * mode=transfer：收款地址（「选择联系人」超链接弹框选人自动填入 + 粘贴按钮）+ gas 费区块（自定义 gas / 代付方选择）；
 * mode=receive：收款地址全文 + 复制大按钮 + 二维码（种子伪 QR SVG，复用身份验证器设置页模式）。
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
  /** V9.39：身份验证器验证码锁定态——锁定期内禁用转账确认 */
  const { locked: twoFaLocked, message: twoFaLockMessage } = useTwoFaLock(account);
  const [assetSymbol, setAssetSymbol] = useState(preselectSymbol || 'USDC');
  const [toAddress, setToAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** V9.68 修订三：gas 档位选择下线——统一按推荐档固定「预估手续费」，用户不再选择/输入 */
  const [gasFee, setGasFee] = useState(String(GAS_BASE_FEE));
  /** V9.4：联系人选择弹框 */
  const [contactPickerOpen, setContactPickerOpen] = useState(false);
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  /** V9.11：凭据确认弹窗（表单校验通过 → 弹邮箱验证码 + 身份验证器验证码 → 验证后完成转账，凭据口径 V9.39） */
  const [credDialogOpen, setCredDialogOpen] = useState(false);
  // V9.60 钱包登录：转账前置登录弹窗
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [credEmailCode, setCredEmailCode] = useState('');
  const [credIssuedCode, setCredIssuedCode] = useState('');
  const [credTwoFaCode, setCredTwoFaCode] = useState('');
  /**
   * V9.10：转账自动关联业务——收款地址 = 汇银 USDC 收款地址（getHkdapReceiveAddress）
   * 且存在「待还款」解押申请（approved）时，提示用户该笔转账将作为解押还款关联仓单；
   * 确认转账后 note 自动写入「解押还款 · 仓单号」，详情弹窗即展示业务关联。
   */
  const [pendingRedemption, setPendingRedemption] = useState<{ redemptionId: string; receiptNo: string; dueTotal: number } | null>(null);

  useEffect(() => {
    if (preselectSymbol) setAssetSymbol(preselectSymbol);
  }, [preselectSymbol]);

  // V9.10：收款地址 = 汇银 USDC 收款地址时，自动检测该商户「待还款」解押申请（approved）
  useEffect(() => {
    if (account !== 'merchant' || mode !== 'transfer') return;
    const hkdapAddr = getHkdapReceiveAddress();
    if (!hkdapAddr || toAddress.trim() !== hkdapAddr) {
      setPendingRedemption(null);
      return;
    }
    const entries = getAllReceiptsWithState();
    for (const { receipt, state } of entries) {
      const pending = state.redemptionHistory.find((r) => r.approvalStatus === 'approved');
      if (pending) {
        const approvedTotal = pending.approvedTotalAmount ?? pending.repaidAmount;
        setPendingRedemption({ redemptionId: pending.id, receiptNo: receipt.receiptNo, dueTotal: approvedTotal });
        return;
      }
    }
    setPendingRedemption(null);
  }, [account, mode, toAddress]);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  /** V9.11 第一步：表单校验通过 → 打开凭据确认弹窗（发送验证码） */
  /** V9.60：打开凭据弹窗并自动发送邮箱验证码（原 handleConfirmTransfer 尾段抽出） */
  const openCredDialog = async () => {
    setCredEmailCode('');
    setCredIssuedCode('');
    setCredTwoFaCode('');
    setCredDialogOpen(true);
    // 弹窗打开即发送验证码（演示环境回显）
    await new Promise((r) => setTimeout(r, 300));
    const result = requestWalletVerificationCode(account, acct.email);
    if (result.success) setCredIssuedCode(result.code || '');
  };

  const handleConfirmTransfer = async () => {
    setError(null);
    if (!toAddress.trim()) { setError('请输入收款地址'); return; }
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) { setError('请输入有效的转账金额'); return; }
    // V9.60 钱包登录前置：未登录先弹登录验证（表单校验通过后才要求登录）
    if (!isWalletLoggedIn(account)) {
      setLoginDialogOpen(true);
      return;
    }
    await openCredDialog();
  };

  /** V9.11 第二步：凭据校验（数据层复验）→ 执行转账 → 进入转账详情页看广播上链进度 */
  const handleTransferWithCredential = async () => {
    setError(null);
    if (!credEmailCode.trim()) { setError('请输入邮箱验证码'); return; }
    if (!credTwoFaCode.trim()) { setError('请输入身份验证器验证码'); return; }
    const amountNum = Number(amount);
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const gasNum = Number(gasFee);
      if (Number.isNaN(gasNum) || gasNum < 0) { setError('请输入有效的 gas 费'); return; }
      const codeCheck = validateWalletVerificationCode(account, acct.email, credEmailCode);
      if (!codeCheck.valid) { setError(codeCheck.message); return; }
      if (!verifyWalletTwoFaCode(account, credTwoFaCode)) {
        setError(getTwoFaLockMessage(account) || `身份验证器验证码不正确（剩余 ${getTwoFaLockState(account).remainingAttempts} 次尝试）`);
        return;
      }
      // V9.10：自动关联解押还款——note 写入业务备注（用户已填 note 时保留并追加仓单号）
      const finalNote = pendingRedemption
        ? (note.trim() ? `${note.trim()}（解押还款 · ${pendingRedemption.receiptNo}）` : `解押还款 · ${pendingRedemption.receiptNo}`)
        : note;
      // V9.112：服务费与账户管理费随转账扣收（两笔名目独立于 gas；服务费=融资款千二封顶内，账户管理费到期才扣）
      const feeCalc = account === 'merchant' && assetSymbol === 'USDC' ? calcMerchantServiceFee(amountNum) : { fee: 0, financedPortion: 0, nonFinancedPortion: amountNum };
      const result = walletTransfer(account, {
        toAddress,
        toLabel: resolveContactLabel(toAddress),
        symbol: assetSymbol,
        amount: amountNum,
        note: finalNote,
        gasFee: gasNum,
        serviceFee: feeCalc.fee,
        serviceFeeNote: feeCalc.fee > 0 ? `融资服务费 ${MERCHANT_FEE_RATE_PCT}（千二）· 封顶内计收 ${feeCalc.financedPortion} USDC 部分` : undefined,
        chargeAccountFee: account === 'merchant' && assetSymbol === 'USDC',
      });
      if (!result.success || !result.account) { setError(result.message || '转账失败'); return; }
      // V9.24：转账非即时完成——登记链上进度并跳转转账详情页
      const record = result.account.transfers[0];
      const asset = result.account.assets.find((a) => a.symbol === assetSymbol);
      const receiptEntry = pendingRedemption
        ? getAllReceiptsWithState().find(({ receipt }) => receipt.receiptNo === pendingRedemption.receiptNo)
        : undefined;
      const pending = recordPendingTransfer({
        walletRecordId: record?.id,
        txHash: record?.txHash || '',
        fromAddress: acct.mpcAddress,
        fromLabel: WALLET_ACCOUNT_LABELS[account],
        toAddress: toAddress.trim(),
        toLabel: resolveContactLabel(toAddress) || '外部地址',
        symbol: assetSymbol,
        amount: amountNum,
        gasFee: record?.gasFee ?? gasNum,
        gasSponsor: record?.gasSponsor ?? 'self',
        chainId: asset?.chain || 'eth',
        contractAddress: asset?.contractAddress,
        note: record?.note,
        bizType: 'wallet_transfer',
        bizLabel: pendingRedemption ? `钱包转账 · 自动关联解押还款 ${pendingRedemption.receiptNo}` : `${WALLET_ACCOUNT_LABELS[account]} · 主动转账`,
        warehouse: receiptEntry ? {
          receiptNo: receiptEntry.receipt.receiptNo,
          receiptName: receiptEntry.receipt.name,
          ownerCompany: receiptEntry.receipt.ownerCompany,
          location: receiptEntry.receipt.warehouse,
          tokenSymbol: receiptEntry.state.mintDelivery?.tokenSymbol,
          pledgeStatusLabel: PLEDGE_STATUS_LABELS[receiptEntry.state.pledgeStatus],
          approvedAmount: pendingRedemption?.dueTotal,
        } : undefined,
        backHref: typeof window !== 'undefined' ? window.location.pathname : '/issuer/warehouse/wallet',
        backLabel: '返回钱包',
      });
      window.location.href = transferDetailHref(pending.id);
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
            </div>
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
          {/* V9.10：解押还款自动关联提示（收款地址 = 汇银收款地址 + 存在待还款申请时显示） */}
          {pendingRedemption && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-800 space-y-0.5">
              <div className="font-medium">检测到待还款解押申请——本笔转账将自动关联该笔解押</div>
              <div>仓单 <span className="font-mono">{pendingRedemption.receiptNo}</span> · 核定应还本息 <b>{pendingRedemption.dueTotal.toLocaleString()} USDC</b></div>
            </div>
          )}
          {/* 转出资产 chips（V9.111：仓单代币/债权凭证只读——不可转出，仅稳定币可转） */}
          <div className="space-y-1.5">
            <Label>转出资产</Label>
            <div className="flex flex-wrap gap-1.5">
              {acct.assets.map((a) => {
                const readonly = isReadOnlyTokenSymbol(a.symbol);
                return (
                  <button
                    key={a.symbol}
                    type="button"
                    title={readonly ? '仓单/债权代币只读 · 不可转出（链上存证资产）' : undefined}
                    className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${assetSymbol === a.symbol ? 'bg-emerald-600 text-white border-emerald-600' : readonly ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed' : 'bg-white border-gray-200 text-gray-600 hover:border-emerald-300'}`}
                    onClick={() => { if (!readonly) setAssetSymbol(a.symbol); }}
                  >
                    {a.symbol} · {a.balance.toLocaleString()}{readonly ? '（只读）' : ''}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-gray-400">仓单数字凭证/债权凭证为链上存证资产，只读展示不可转出；仅稳定币（USDC/HKDAP/USDT）可转账。</p>
          </div>
          <div className="space-y-1.5">
            <Label>收款地址 <span className="text-red-500">*</span></Label>
            <div className="flex gap-2">
              <Input ref={addressInputRef} value={toAddress} onChange={(e) => setToAddress(e.target.value)} placeholder="0x…" className="font-mono" />
              <Button variant="outline" className="h-9 px-3 text-xs shrink-0" onClick={handlePaste}>粘贴</Button>
            </div>
            {acct.contacts.length > 0 && (
              <button
                type="button"
                className="text-xs text-sky-600 hover:text-sky-700 hover:underline underline-offset-2 w-fit"
                onClick={() => setContactPickerOpen(true)}
              >
                选择联系人
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>转账金额 <span className="text-red-500">*</span></Label>
              <button type="button" className="text-xs text-sky-600 hover:text-sky-700 font-medium" onClick={handleTransferAll}>全部转账</button>
            </div>
            <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
          </div>
          {/* V9.68 修订三：Gas 费固定展示；V9.112 两笔名目拆列——真实链上 gas 费 + 平台服务费（严禁混同） */}
          <div className="rounded-lg border border-gray-200 bg-gray-50/60 px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">预估手续费（链上 gas 费）</span>
              <span className="font-mono text-sm font-medium text-gray-800">{gasFee} {assetSymbol}</span>
            </div>
            {/* V9.112 平台服务费（merchant）：融资款优先扣千二（累计封顶=融资总额×0.2%），吃满封顶只收 gas */}
            {account === 'merchant' && assetSymbol === 'USDC' && (() => {
              const fee = calcMerchantServiceFee(Number(amount) || 0);
              const quota = getMerchantFeeQuota();
              return (
                <>
                  <div className="flex items-center justify-between border-t border-gray-100 pt-1.5">
                    <span className="text-sm text-gray-500">平台服务费（融资服务费 · 千二 · 封顶内）</span>
                    <span className="font-mono text-sm font-medium text-gray-800">{fee.fee} {FEE_SYMBOL}</span>
                  </div>
                  <div className="text-[11px] text-gray-400 leading-relaxed">
                    服务费与链上 gas 费为两笔独立名目；累计融资 {quota.financedTotal.toLocaleString()} USDC · 服务费封顶 {quota.feeCap} · 已收 {quota.feeChargedTotal} · 余量 {quota.remaining}（封顶吃满后仅收 gas 费）
                  </div>
                  {(Number(amount) || 0) > 0 && (
                    <div className="text-[11px] text-gray-500">
                      本笔拆分：融资额度内 {fee.financedPortion}（计千二）+ 超出部分 {fee.nonFinancedPortion}（只收 gas）
                    </div>
                  )}
                </>
              );
            })()}
            {/* V9.112 账户管理费提示（纯钱包用户兜底 · 100 USDC/年 · 有融资免收） */}
            {account === 'merchant' && (() => {
              const due = getAccountManagementFeeDue(account);
              if (!due.due) return due.waived ? (
                <div className="text-[11px] text-emerald-600 border-t border-gray-100 pt-1.5">账户管理费：本年度免收（{due.waiveReason}）</div>
              ) : null;
              return (
                <div className="flex items-center justify-between border-t border-gray-100 pt-1.5">
                  <span className="text-sm text-amber-600">账户管理费（{new Date().getFullYear()} 年度 · 待扣收）</span>
                  <span className="font-mono text-sm font-medium text-amber-700">{due.amount} {FEE_SYMBOL}</span>
                </div>
              );
            })()}
            {/* V9.112 最大可转金额提示（余额不够覆盖金额+gas+服务费+管理费时） */}
            {(Number(amount) || 0) > 0 && account === 'merchant' && assetSymbol === 'USDC' && (() => {
              const amountNum = Number(amount);
              const balance = acct.assets.find((a) => a.symbol === 'USDC')?.balance ?? 0;
              const fee = calcMerchantServiceFee(amountNum);
              const due = getAccountManagementFeeDue(account);
              const totalDebit = amountNum + Number(gasFee || 0) + fee.fee + (due.due ? due.amount : 0);
              if (balance >= totalDebit) return null;
              const maxTransferable = Math.max(0, Math.floor((balance - Number(gasFee || 0) - (due.due ? due.amount : 0)) * 100) / 100);
              return (
                <div className="text-[11px] text-red-600 border-t border-gray-100 pt-1.5">
                  余额不足：合计扣减 {totalDebit}（金额+gas+服务费{due.due ? '+账户管理费' : ''}）超过可用 {balance} · 最大可转 {maxTransferable} {assetSymbol}
                </div>
              );
            })()}
          </div>
          <div className="space-y-1.5">
            <Label>备注（选填）</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="备注（选填）" />
          </div>
          <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleConfirmTransfer} disabled={submitting}>
            <Send className="h-4 w-4 mr-1" />
            确认转账
          </Button>
        </CardContent>
      </Card>

      {/* V9.11：转账凭据确认弹窗（邮箱验证码 + 身份验证器验证码，V9.39） */}
      <Dialog open={credDialogOpen} onOpenChange={(open) => !open && setCredDialogOpen(false)}>
        <DialogContent className="sm:max-w-md max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>转账安全验证</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
            <div className="rounded-lg bg-gray-50 border border-gray-200 p-2.5 space-y-1 text-xs">
              <div className="flex justify-between"><span className="text-gray-500">转出资产</span><span className="font-medium">{assetSymbol} {Number(amount || 0).toLocaleString()}</span></div>
              <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">收款地址</span><span className="font-mono text-right break-all">{toAddress || '—'}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">预估手续费</span><span className="font-mono">{gasFee} {assetSymbol}</span></div>
              {pendingRedemption && <div className="flex justify-between"><span className="text-gray-500">业务关联</span><span className="text-[11px] text-emerald-700">解押还款 · {pendingRedemption.receiptNo}</span></div>}
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />邮箱验证码</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                <Input value={credEmailCode} onChange={(e) => setCredEmailCode(e.target.value)} placeholder="输入6位验证码" className="h-9 font-mono" />
                <Button
                  variant="outline"
                  className="h-9 text-xs"
                  onClick={async () => {
                    const result = requestWalletVerificationCode(account, acct.email);
                    if (result.success) setCredIssuedCode(result.code || '');
                  }}
                >
                  发送验证码
                </Button>
              </div>
              {credIssuedCode && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{credIssuedCode}</span>（演示环境回显）</p>
              )}
            </div>
            {/* V9.39：转账凭据替换为身份验证器（TOTP 动态验证码） */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1"><Smartphone className="h-3.5 w-3.5" />身份验证器验证码</Label>
              <Input type="text" maxLength={6} inputMode="numeric" value={credTwoFaCode} onChange={(e) => setCredTwoFaCode(e.target.value.replace(/\D/g, ''))} className="h-9 font-mono tracking-widest" placeholder="验证器 6 位动态码" />
              <p className="text-[11px] text-gray-400">打开验证器 App 获取当前动态码（演示环境可输入 123456）</p>
            </div>
            {/* V9.39：身份验证器连续错误达上限后的锁定提示 */}
            <WalletTwoFaLockNotice message={twoFaLockMessage} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCredDialogOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleTransferWithCredential} disabled={submitting || twoFaLocked} title={twoFaLocked ? twoFaLockMessage || undefined : undefined}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
              确认并转账
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.4：联系人选择弹框（选择后自动填入收款地址） */}
      <Dialog open={contactPickerOpen} onOpenChange={setContactPickerOpen}>
        <DialogContent className="sm:max-w-md max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>选择联系人</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {acct.contacts.map((c) => (
              <button
                key={c.id}
                type="button"
                className="w-full text-left border border-gray-200 rounded-lg p-3 hover:border-sky-300 hover:bg-sky-50/50 transition-colors"
                onClick={() => {
                  setToAddress(c.address);
                  setContactPickerOpen(false);
                  toast.success(`已填入联系人「${c.name}」的收款地址`);
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-800">{c.name}</span>
                  {c.system && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">默认</Badge>}
                </div>
                <div className="text-[11px] text-gray-400 font-mono mt-1 break-all">{c.address}</div>
              </button>
            ))}
            {acct.contacts.length === 0 && (
              <p className="text-center text-sm text-gray-400 py-6">暂无联系人</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* V9.60 钱包登录弹窗：转账前置登录（表单校验通过后触发） */}
      <WalletLoginDialog
        open={loginDialogOpen}
        onOpenChange={setLoginDialogOpen}
        kind={account}
        onSuccess={() => { void openCredDialog(); }}
      />
    </div>
  );
}

/** V9.5：gas 档位定义（费率以转出代币计价；slow 0.5x / recommended 1x / fast 2x 基准费率） */
const GAS_BASE_FEE = 0.0001;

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
