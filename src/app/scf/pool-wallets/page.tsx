'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Landmark, Wallet, CircleDollarSign, Loader2 } from 'lucide-react';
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
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

/**
 * 质押池钱包地址（汇银供应链金融后台 · 独立配置页）
 * 配置质押池的三个接收地址：RWA 代币接收地址（商户质押转币入池托管）、HKDAP 接收地址（商户解押还款收款）、
 * 逾期仓单（RWA 代币）接收地址（到期处置后归汇银的代币转移地址）。
 * 财务管理员可修改（0x 42 位格式校验，变更留痕，实时同步发行方门户）；业务管理员只读（显示「财务专用」）；演示直进全权限。
 * V6.8 起本页仅承载地址配置——地址代币资产明细与操作已合并至「逾期待处置 · 归属汇银仓单」。
 */
export default function ScfPoolWalletsPage() {
  usePledgePoolConfigSignal();
  const { can } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  /** 单地址编辑弹窗（V7.1/V8.0）：仅 HKDAP 地址可编辑——B/C 地址由托管系统分配（只读） */
  const [editingField, setEditingField] = useState<'hkdap' | null>(null);
  const [addrInput, setAddrInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted]);

  /** 打开单地址编辑弹窗（预填当前值；仅 HKDAP） */
  const openEditDialog = (field: 'hkdap') => {
    if (!poolConfig) return;
    setAddrInput(poolConfig.hkdapReceiveAddress);
    setEditingField(field);
  };

  /** 保存单地址：校验 0x 42 位格式后写入配置并留痕 */
  const handleSave = async () => {
    if (!editingField) return;
    const addrRe = /^0x[a-fA-F0-9]{40}$/;
    if (!addrRe.test(addrInput.trim())) {
      toast.error('地址格式不正确：需为 0x 开头的 42 位十六进制地址');
      return;
    }
    setSaving(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const patch = { hkdapReceiveAddress: addrInput.trim() };
      updatePledgePoolConfig(patch, '汇银财务管理员', 'HKDAP 接收地址调整');
      setPoolConfig(getPledgePoolConfig());
      setEditingField(null);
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
          质押池三个接收地址的配置与维护（财务管理员专用 · 变更留痕）
        </p>
      </div>

      {!mounted || !poolConfig ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="text-base">接收地址</CardTitle>
              {!canEdit && (
                <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">财务专用 · 仅可查看</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {/* ① 质押池 RWA 代币接收地址（V8.0：托管系统分配 · 只读） */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-1.5 flex flex-col">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" />质押池RWA 代币接收地址（商户质押转入托管）<span className="text-[10px] text-emerald-700 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5">托管分配 · 只读</span></div>
                <CopyableValue value={poolConfig.rwaReceiveAddress} label="RWA 代币接收地址" className="text-sm" />
                <p className="text-[11px] text-gray-400 flex-1">商户发起质押、发起托管指令转币入池时，RWA 代币转账至该地址由质押池托管。</p>
              </div>
              {/* ② 商户解质押还款接收地址（HKDAP · 手输） */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-1.5 flex flex-col">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><CircleDollarSign className="h-3.5 w-3.5" />商户解质押还款接收地址（HKDAP 接收地址）</div>
                {poolConfig.hkdapReceiveAddress ? (
                  <CopyableValue value={poolConfig.hkdapReceiveAddress} label="HKDAP 接收地址" className="text-sm" />
                ) : (
                  <p className="text-sm text-amber-600">未配置 — 点击「修改」填写</p>
                )}
                <p className="text-[11px] text-gray-400 flex-1">商户解押还款时，本息 HKDAP 经第三方托管钱包系统转入该地址；汇银确认回款时人工核对到账。</p>
                {canEdit && (
                  <Button size="sm" variant="outline" className="h-7 text-xs self-start" onClick={() => openEditDialog('hkdap')}>修改</Button>
                )}
              </div>
              {/* ③ 逾期仓单（RWA 代币）接收地址（V8.0：托管系统分配 · 只读） */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-1.5 flex flex-col">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Landmark className="h-3.5 w-3.5" />逾期仓单（RWA 代币）接收地址<span className="text-[10px] text-emerald-700 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5">托管分配 · 只读</span></div>
                <CopyableValue value={poolConfig.overdueReceiveAddress} label="逾期仓单接收地址" className="text-sm" />
                <p className="text-[11px] text-gray-400 flex-1">质押期限届满未赎回执行处置后，被质押的 RWA 代币归汇银并转移至该地址。</p>
              </div>
            </div>
            <p className="text-[11px] text-gray-400">
              RWA 代币接收地址与逾期仓单（RWA 代币）接收地址由 RWA 代币托管钱包系统统一分配与管理（只读展示）；HKDAP 接收地址由汇银财务管理员配置并留痕，修改后实时同步发行方门户。
            </p>
          </CardContent>
        </Card>
      )}

      {/* 单地址修改弹窗（V7.1）：每个地址卡独立「修改」按钮打开 */}
      <Dialog open={editingField !== null} onOpenChange={(open) => !open && setEditingField(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>修改商户解质押还款接收地址（HKDAP 接收地址）</DialogTitle>
            <DialogDescription>填写商户解押还款本息 HKDAP 的收款地址（0x 开头 42 位 EVM 地址）</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>HKDAP 接收地址</Label>
              <Input value={addrInput} onChange={(e) => setAddrInput(e.target.value)} className="h-10 font-mono text-xs" placeholder="0x..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingField(null)}>取消</Button>
            <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              保存地址
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
