'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Landmark, Wallet, CircleDollarSign, Loader2, Coins, Eye } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import {
  getPledgePoolConfig, updatePledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig,
} from '@/lib/pledge-pool-config';
import { useScfPermission } from '@/lib/scf-roles';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal, type WarehouseTokenizationState,
} from '@/lib/warehouse-tokenization';
import { formatTokenAmount } from '@/lib/warehouse-receipts';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * 质押池钱包地址（汇银供应链金融后台 · 独立配置页）
 * 配置质押池的两个接收地址：RWA 代币接收地址（商户质押转币入池托管）与 HKDAP 接收地址（商户解押还款收款）。
 * 财务管理员可修改（0x 42 位格式校验，变更留痕，实时同步发行方门户）；业务管理员只读（显示「财务专用」）；演示直进全权限。
 */
export default function ScfPoolWalletsPage() {
  usePledgePoolConfigSignal();
  const { can } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [editing, setEditing] = useState(false);
  const [rwaAddrInput, setRwaAddrInput] = useState('');
  const [hkdapAddrInput, setHkdapAddrInput] = useState('');
  const [overdueAddrInput, setOverdueAddrInput] = useState('');
  const [saving, setSaving] = useState(false);
  const warehouseSignal = useWarehouseTokenizationSignal();

  useEffect(() => setMounted(true), []);

  const [receipts, setReceipts] = useState<{ receipt: { id: string; receiptNo: string; name: string }; state: WarehouseTokenizationState }[]>([]);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted]);

  // 地址代币资产数据（挂载/信号后聚合）
  useEffect(() => {
    if (!mounted) return;
    setReceipts(getAllReceiptsWithState());
  }, [mounted, warehouseSignal]);

  /** 保存地址：校验 0x 42 位格式后写入配置并留痕 */
  const handleSave = async () => {
    const addrRe = /^0x[a-fA-F0-9]{40}$/;
    if (!addrRe.test(rwaAddrInput.trim()) || !addrRe.test(hkdapAddrInput.trim()) || !addrRe.test(overdueAddrInput.trim())) {
      toast.error('地址格式不正确：需为 0x 开头的 42 位十六进制地址');
      return;
    }
    setSaving(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      updatePledgePoolConfig(
        { rwaReceiveAddress: rwaAddrInput.trim(), hkdapReceiveAddress: hkdapAddrInput.trim(), overdueReceiveAddress: overdueAddrInput.trim() },
        '汇银财务管理员',
        '池钱包地址调整',
      );
      setPoolConfig(getPledgePoolConfig());
      setEditing(false);
      toast.success('池钱包地址已更新', { description: '发行方门户质押/解押流程的收款地址已同步（变更留痕）' });
    } finally {
      setSaving(false);
    }
  };

  const canEdit = can('pledge.release');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Landmark className="h-6 w-6 text-indigo-600" />
          质押池钱包地址
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          质押池两个接收地址的配置与维护（财务管理员专用 · 变更留痕）
        </p>
      </div>

      {!mounted || !poolConfig ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="text-base">接收地址</CardTitle>
              {canEdit ? (
                editing ? null : (
                  <Button size="sm" variant="outline" onClick={() => { setRwaAddrInput(poolConfig.rwaReceiveAddress); setHkdapAddrInput(poolConfig.hkdapReceiveAddress); setOverdueAddrInput(poolConfig.overdueReceiveAddress); setEditing(true); }}>
                    修改地址
                  </Button>
                )
              ) : (
                <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">财务专用 · 仅可查看</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {editing ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>质押池RWA 代币接收地址（商户质押转入托管）</Label>
                  <Input value={rwaAddrInput} onChange={(e) => setRwaAddrInput(e.target.value)} className="h-10 font-mono text-xs" placeholder="0x..." />
                </div>
                <div className="space-y-1.5">
                  <Label>商户解质押还款接收地址（HKDAP 接收地址）</Label>
                  <Input value={hkdapAddrInput} onChange={(e) => setHkdapAddrInput(e.target.value)} className="h-10 font-mono text-xs" placeholder="0x..." />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>逾期仓单（RWA 代币）接收地址（到期未赎回处置后归属汇银）</Label>
                  <Input value={overdueAddrInput} onChange={(e) => setOverdueAddrInput(e.target.value)} className="h-10 font-mono text-xs" placeholder="0x..." />
                </div>
                <div className="sm:col-span-2 flex items-center justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(false)}>取消</Button>
                  <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={handleSave} disabled={saving}>
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                    保存地址
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg border border-gray-200 p-4 space-y-1.5">
                  <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" />质押池RWA 代币接收地址（商户质押转入托管）</div>
                  <CopyableValue value={poolConfig.rwaReceiveAddress} label="RWA 代币接收地址" className="text-sm" />
                  <p className="text-[11px] text-gray-400">商户发起质押、钱包签名转币入池时，RWA 代币转账至该地址由质押池托管。</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-4 space-y-1.5">
                  <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><CircleDollarSign className="h-3.5 w-3.5" />商户解质押还款接收地址（HKDAP 接收地址）</div>
                  <CopyableValue value={poolConfig.hkdapReceiveAddress} label="HKDAP 接收地址" className="text-sm" />
                  <p className="text-[11px] text-gray-400">商户解押还款时，本息 HKDAP 经第三方托管钱包系统转入该地址；汇银确认回款时人工核对到账。</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-4 space-y-1.5">
                  <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Landmark className="h-3.5 w-3.5" />逾期仓单（RWA 代币）接收地址</div>
                  <CopyableValue value={poolConfig.overdueReceiveAddress} label="逾期仓单接收地址" className="text-sm" />
                  <p className="text-[11px] text-gray-400">质押期限届满未赎回执行处置后，被质押的 RWA 代币归汇银并转移至该地址。</p>
                </div>
              </div>
            )}
            <p className="text-[11px] text-gray-400">
              地址由汇银财务管理员配置并留痕，修改后实时同步发行方门户（商户侧质押/解押流程展示的收款地址即为此处配置值）；逾期处置的代币转移地址仅汇银内部使用。
            </p>
          </CardContent>
        </Card>
      )}

      {/* 地址代币资产（V6.1 新增，V6.8 收敛为汇总行） */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Coins className="h-4 w-4 text-indigo-600" />
            地址代币资产
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* 逾期接收地址 · 汇总行（V6.8 收敛）：明细与操作已合并至「逾期待处置」页，本页仅保留计数汇总与跳转 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Landmark className="h-3.5 w-3.5 text-indigo-600" />
              逾期仓单（RWA 代币）接收地址 · 已归入代币
              <span className="text-[11px] font-normal text-gray-400">
                {receipts.filter(({ state }) => state.ownership === 'held_by_huiyin').length} 个 / 合计 {formatTokenAmount(receipts.filter(({ state }) => state.ownership === 'held_by_huiyin').reduce((s, { state }) => s + (state.mintDelivery?.mintedAmount ?? 1), 0))} 个代币
              </span>
            </div>
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-gray-500">
                该地址已归入代币的明细与操作（在钱包中查看 / 解押释放 / 自行销毁）已合并至「逾期待处置 · 归属汇银仓单」模块——本页不再重复展示明细。
              </p>
              <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={() => { window.location.href = '/scf/receipts'; }}>
                <Eye className="h-3.5 w-3.5 mr-1" /> 前往逾期待处置查看
              </Button>
            </div>
          </div>

        </CardContent>
      </Card>

    </div>
  );
}
