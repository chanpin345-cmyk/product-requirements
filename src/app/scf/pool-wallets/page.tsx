'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Landmark, Wallet, CircleDollarSign, FileText, Loader2, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import {
  getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig,
} from '@/lib/pledge-pool-config';
import { useScfPermission } from '@/lib/scf-roles';
import { getHkdapReceiveAddress, useMpcWalletSignal } from '@/lib/mpc-wallet';

/**
 * 质押池钱包地址（金融机构供应链金融后台 · 独立配置页）
 * 展示质押池的四个接收地址：仓单数字化凭证接收地址（商户质押转币入池托管）、USDC接收地址（商户解押还款收款）、
 * 逾期仓单（仓单数字化凭证）接收地址（到期处置后归金融机构的数字凭证转移地址）、
 * 债权收益权数字凭证托管钱包（D·金融机构托管，持有全部债权收益权数字凭证）。
 * V9.1：USDC接收地址自动联动金融机构管理员钱包地址（只读展示，不再手输；未激活显示激活引导）；
 * B/C 地址由托管系统分配（只读）。
 */
export default function ScfPoolWalletsPage() {
  usePledgePoolConfigSignal();
  useMpcWalletSignal();
  const { can } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted]);

  /** V9.1：USDC接收地址自动联动金融机构管理员钱包地址（未激活返回 null → 引导激活） */
  const hkdapAddress = mounted ? getHkdapReceiveAddress() : null;

  const canEdit = can('pool.wallet.edit');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Landmark className="h-6 w-6 text-indigo-600" />
          质押池钱包地址
        </h1>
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
            <div className="grid gap-3 sm:grid-cols-2">
              {/* ① 质押池 仓单数字化凭证接收地址（V8.0：托管系统分配 · 只读） */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-1.5 flex flex-col">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" />质押池仓单数字化凭证接收地址<span className="text-[10px] text-emerald-700 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5">托管分配 · 只读</span></div>
                <CopyableValue value={poolConfig.rwaReceiveAddress} label="仓单数字化凭证接收地址" className="text-sm" />
              </div>
              {/* ② 商户解质押还款接收地址（V9.1：USDC 联动金融机构管理员钱包 · 自动） */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-1.5 flex flex-col">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><CircleDollarSign className="h-3.5 w-3.5" />商户解质押还款接收地址<span className="text-[10px] text-emerald-700 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5">联动金融机构钱包 · 自动</span></div>
                {hkdapAddress ? (
                  <CopyableValue value={hkdapAddress} label="USDC接收地址" className="text-sm" />
                ) : (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-800 space-y-1.5">
                    <div className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />金融机构钱包未激活——请先在「用户钱包」完成激活</div>
                    <Button size="sm" className="h-7 text-xs bg-amber-600 hover:bg-amber-700" asChild>
                      <Link href="/scf/wallet">去激活</Link>
                    </Button>
                  </div>
                )}
              </div>
              {/* ③ 逾期仓单（仓单数字化凭证）接收地址（V8.0：托管系统分配 · 只读） */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-1.5 flex flex-col">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Landmark className="h-3.5 w-3.5" />逾期仓单（仓单数字化凭证）接收地址<span className="text-[10px] text-emerald-700 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5">托管分配 · 只读</span></div>
                <CopyableValue value={poolConfig.overdueReceiveAddress} label="逾期仓单接收地址" className="text-sm" />
              </div>
              {/* ④ 债权收益权数字凭证托管钱包（D · 金融机构托管：持有全部债权收益权数字凭证，联动金融机构管理员钱包 · 自动） */}
              <div className="rounded-lg border border-gray-200 p-4 space-y-1.5 flex flex-col">
                <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />债权收益权数字凭证托管钱包（D）<span className="text-[10px] text-emerald-700 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5">联动金融机构钱包 · 自动</span></div>
                {hkdapAddress ? (
                  <CopyableValue value={hkdapAddress} label="债权收益权数字凭证托管钱包地址" className="text-sm" />
                ) : (
                  <div className="text-xs text-amber-700">金融机构钱包未激活——激活后自动联动</div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

    </div>
  );
}
