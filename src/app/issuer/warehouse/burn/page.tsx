'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Flame, Loader2, Building2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, burnTokens, useWarehouseTokenizationSignal, PLEDGE_STATUS_LABELS,
} from '@/lib/warehouse-tokenization';
import { recordCustodyInstruction } from '@/lib/custody-ledger';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import { hasWarehouseIssuerProfile, useWarehouseIssuerProfileSignal } from '@/lib/warehouse-issuer-profile';
import { checkIssuerActionGuard } from '@/lib/issuer-action-guard';
import { getMpcWalletAccount, requestWalletVerificationCode, validateWalletVerificationCode } from '@/lib/mpc-wallet';

/**
 * 数字凭证销毁（发行方门户 · 独立页面，与质押/解质押入口分离）
 * 直接输入未被质押的数字凭证数量，确认指令后由 数字化凭证托管钱包系统执行销毁——无需录入品类/效期/数量换算、无需连接钱包。
 * 所有未质押的数字凭证均可销毁（含从未质押与已解押）· 无需审批 · 不触发仓库动作
 */
export default function TokenBurnPage() {
  const router = useRouter();
  useWarehouseTokenizationSignal();
  const profileSignal = useWarehouseIssuerProfileSignal();
  const [mounted, setMounted] = useState(false);
  /** 企业信息完善状态（联合登录后未完善不可销毁） */
  const [profileComplete, setProfileComplete] = useState(true);
  const [burnDialogOpen, setBurnDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [burnAmount, setBurnAmount] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  // V9.68 销毁前置校验：邮箱验证码（钱包绑定邮箱 · 10 分钟有效 · 演示回显）
  const [emailCode, setEmailCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => setMounted(true), []);
  // 企业信息完善状态（同工作台/质押池口径）
  useEffect(() => {
    setProfileComplete(hasWarehouseIssuerProfile());
  }, [profileSignal, mounted]);

  const receipts = useMemo(() => (mounted ? getAllReceiptsWithState() : []), [mounted]);
  const burnable = receipts.filter(({ state }) =>
    state.alternativeListingStatus === 'delivered_to_issuer'
    && ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus),
  );
  const selected = useMemo(() => burnable.find((r) => r.receipt.id === selectedReceiptId) || null, [burnable, selectedReceiptId]);

  const burnRecords = useMemo(
    () => receipts.flatMap(({ receipt, state }) => state.burnHistory.map((b) => ({ ...b, receiptNo: receipt.receiptNo }))),
    [receipts],
  );

  /** 计算该仓单当前可销毁的最大数字凭证数量：1 数字凭证 − 当前在押凭证数量（部分解押后按剩余在押扣减） */
  const getBurnableMax = (receiptId: string): number => {
    const entry = receipts.find((r) => r.receipt.id === receiptId);
    if (!entry) return 1;
    const { pledge, pledgeStatus } = entry.state;
    if (!pledge) return 1;
    if (pledgeStatus === 'pledged' || pledgeStatus === 'approved' || pledgeStatus === 'accruing') {
      // 全额在押（尚未解押）
      return Math.max(0, 1 - pledge.tokenAmount);
    }
    if (pledgeStatus === 'partially_redeemed') {
      // 部分解押：剩余在押 = 质押总量 − 已解押量
      const redeemed = entry.state.redemptionHistory.reduce((sum, r) => sum + r.redeemedTokenAmount, 0);
      return Math.max(0, 1 - (pledge.tokenAmount - redeemed));
    }
    return 1;
  };

  const openBurnDialog = (receiptId: string) => {
    // 拦截（V9.75 修订二）：企业信息（授信申请随附归档）未完善不可销毁数字凭证——KYB 拦截改开授信申请弹窗
    const guard = checkIssuerActionGuard();
    if (!guard.ok) {
      if (guard.blocker === 'profile') {
        router.push('/issuer/warehouse/credit-application');
        toast.warning('请先完成授信申请');
        return;
      }
      toast.warning(guard.title, { description: guard.description });
      router.push('/issuer/warehouse/wallet');
      return;
    }
    setSelectedReceiptId(receiptId);
    setBurnAmount(String(getBurnableMax(receiptId)));
    // V9.110 演示预填：销毁凭据验证码直接填入演示回显码
    const demoCode = requestWalletVerificationCode('merchant', getMpcWalletAccount('merchant')?.email || '');
    setEmailCode(demoCode.code || '');
    setIssuedCode(demoCode.code || '');
    setBurnDialogOpen(true);
  };

  const handleBurn = async () => {
    if (!selectedReceiptId || !selected) return;
    const amount = Number(burnAmount);
    const max = getBurnableMax(selectedReceiptId);
    if (!amount || amount <= 0) {
      toast.error('请输入有效的销毁数字凭证数量');
      return;
    }
    if (amount > max + 1e-9) {
      toast.error(`销毁数量超出未质押数字凭证余额（最多 ${formatTokenAmount(max)} 个）`);
      return;
    }
    // V9.68：销毁前置邮箱验证码校验（钱包绑定邮箱 · 独立于授信状态——失效商户也可销毁，但需验证身份）
    const wallet = getMpcWalletAccount('merchant');
    if (!wallet) {
      toast.error('钱包未激活，无法销毁数字凭证');
      return;
    }
    if (!validateWalletVerificationCode('merchant', wallet.email, emailCode).valid) {
      toast.error('请输入正确的邮箱验证码', { description: '销毁数字凭证需先向钱包绑定邮箱发送验证码并验证身份' });
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const timestamp = Date.now();
      const txHash = `0x${timestamp.toString(16).padStart(8, '0')}...burn`;
      burnTokens(selectedReceiptId, amount, txHash);
      recordCustodyInstruction({
        action: '托管指令 · 发行方销毁',
        receiptNo: selected?.receipt.receiptNo || '—',
        detail: `${amount} 个未质押数字凭证在商家共用地址（A）执行销毁`,
        sourcePortal: '发行方门户',
        confirmedBy: '无锡仓商户',
      });
      toast.success('数字凭证销毁完成（链上已生效）', {
        description: `销毁 ${formatTokenAmount(amount)} 个数字凭证 · TxHash ${txHash.slice(0, 14)}…`,
      });
      setBurnDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Flame className="h-6 w-6 text-red-600" />
          数字凭证销毁
        </h1>
      </div>

      {/* V9.111 销毁本期全关：页面入口下线（功能保留日后可开）——直达路由显示不可用横幅并禁用操作 */}
      <div className="rounded-xl border-2 border-gray-300 bg-gray-50 p-4 flex items-start gap-3">
        <div className="h-10 w-10 rounded-lg bg-gray-400 text-white flex items-center justify-center shrink-0">
          <Flame className="h-5 w-5" />
        </div>
        <div>
          <div className="font-semibold text-gray-700">代币销毁功能本期暂不可用</div>
          <div className="text-xs text-gray-500 mt-0.5">代币销毁功能本期暂不可用</div>
        </div>
      </div>

      {/* V9.75 修订二：未完善提示改授信导向（客户信息清单随授信申请提交，KYB 弹窗下线） */}
      {mounted && !profileComplete && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="font-semibold text-gray-900">请先完成授信申请</div>
          </div>
          <Button className="bg-amber-600 hover:bg-amber-700 shrink-0" onClick={() => router.push('/issuer/warehouse/credit-application')}>
            <Building2 className="h-4 w-4 mr-1" /> 去申请授信
          </Button>
        </div>
      )}

      {/* V9.75 修订二：授信申请弹窗（客户信息清单随申请提交） */}

      {/* 可销毁数字凭证 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">未质押数字凭证（可销毁，{burnable.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : burnable.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm text-gray-400">暂无可销毁的未质押数字凭证</p>
              <p className="text-xs text-gray-400">或先在 <Link href="/issuer/warehouse/pledge-pool" className="text-emerald-700 underline underline-offset-2">金融机构质押池</Link> 解质押</p>
            </div>
          ) : (
            burnable.map(({ receipt, state }) => {
              const max = getBurnableMax(receipt.id);
              return (
                <div key={receipt.id} className="border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
                      <Badge variant="outline" className="text-[11px]">{PLEDGE_STATUS_LABELS[state.pledgeStatus]}</Badge>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      仓单价值 {formatReceiptValue(receipt.totalValue)}
                      {max < 1 ? ` · 在押 ${formatTokenAmount(1 - max)} 个，未质押余额 ${formatTokenAmount(max)} 个` : ' · 未质押余额 1 个'}
                    </div>
                  </div>
                  {/* 销毁本期全关：操作按钮禁用（功能保留） */}
                  <Button size="sm" variant="destructive" disabled title="销毁功能本期暂不可用（入口已下线，功能保留日后可开）">
                    <Flame className="h-3.5 w-3.5 mr-1" /> 销毁数字凭证
                  </Button>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 销毁记录 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">销毁记录（{burnRecords.length}）</CardTitle>
        </CardHeader>
        <CardContent>
          {burnRecords.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">暂无销毁记录</p>
          ) : (
            <div className="space-y-2">
              {burnRecords.map((r) => (
                <div key={r.id} className="border border-gray-100 rounded-lg p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-medium text-gray-800 font-mono text-sm">{r.receiptNo}</span>
                    <Badge className={r.burnedBy === 'huiyin' ? 'bg-purple-100 text-purple-800 hover:bg-purple-100' : 'bg-red-100 text-red-800 hover:bg-red-100'}>
                      {r.burnedBy === 'huiyin' ? '金融机构到期处置销毁' : '发行方主动销毁'}
                    </Badge>
                    <span className="text-gray-600">销毁数字凭证 <b>{formatTokenAmount(r.burnedTokenAmount)} 个</b></span>
                    <span className="text-xs text-gray-400 font-mono">{r.burnTxHash.slice(0, 16)}…</span>
                    <span className="text-xs text-gray-400 ml-auto">{new Date(r.burnedAt).toLocaleString('zh-CN')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 销毁确认 Dialog：输入数量 → 签名销毁 */}
      <Dialog open={burnDialogOpen} onOpenChange={setBurnDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-red-600" />
              数字凭证销毁（Burn）
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 font-mono text-xs">{selected.receipt.receiptNo}</span>
                  <span className="font-bold text-red-700">{formatReceiptValue(selected.receipt.totalValue)}</span>
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  未质押数字凭证余额：<b>{formatTokenAmount(getBurnableMax(selected.receipt.id))} 个</b>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>销毁数字凭证数量</Label>
                <Input
                  type="number"
                  min={0}
                  max={getBurnableMax(selected.receipt.id)}
                  step="0.0001"
                  value={burnAmount}
                  onChange={(e) => setBurnAmount(e.target.value)}
                />
              </div>
              {/* V9.68 销毁前置校验：邮箱验证码（身份验证——不区分授信状态，销毁均需验证） */}
              <div className="space-y-1.5">
                <Label>
                  邮箱验证码 <span className="text-red-500">*</span>
                  <span className="text-[11px] font-normal text-gray-400 ml-1">销毁前身份验证（钱包绑定邮箱）</span>
                </Label>
                <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-2">
                  <Input
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value)}
                    placeholder="输入 6 位验证码"
                    maxLength={6}
                    className="h-10 font-mono"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10"
                    disabled={sendingCode || cooldown > 0}
                    onClick={async () => {
                      const wallet = getMpcWalletAccount('merchant');
                      if (!wallet) { toast.error('钱包未激活'); return; }
                      setSendingCode(true);
                      try {
                        await new Promise((r) => setTimeout(r, 400));
                        const result = requestWalletVerificationCode('merchant', wallet.email);
                        if (!result.success) { toast.error(result.message); return; }
                        setIssuedCode(result.code || '');
                        setEmailCode(result.code || '');
                        setCooldown(60);
                        const timer = setInterval(() => setCooldown((c) => { if (c <= 1) { clearInterval(timer); return 0; } return c - 1; }), 1000);
                      } finally {
                        setSendingCode(false);
                      }
                    }}
                  >
                    {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : cooldown > 0 ? `${cooldown}s` : '发送验证码'}
                  </Button>
                </div>
                {issuedCode && (
                  <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                    验证码：<span className="font-mono font-semibold">{issuedCode}</span>（演示环境回显，10 分钟内有效）
                  </p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBurnDialogOpen(false)}>取消</Button>
            <Button variant="destructive" onClick={handleBurn} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Flame className="h-4 w-4 mr-1" />}
              确认指令 · 由托管系统销毁
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
