'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { addWalletContact, getMpcWalletAccount, removeWalletContact, useMpcWalletSignal, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 联系人面板（共享组件）：联系人列表 + 添加/删除（默认联系人不可删）。
 */
export function WalletContactsPanel({ account }: { account: WalletAccountKind }) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const handleAdd = () => {
    setError(null);
    const result = addWalletContact(account, { name, address });
    if (!result.success) { setError(result.message || '添加失败'); return; }
    toast.success(`联系人「${name.trim()}」已添加`);
    setName('');
    setAddress('');
    setAddOpen(false);
  };

  const handleRemove = (id: string, isSystem: boolean | undefined) => {
    if (isSystem) return;
    const result = removeWalletContact(account, id);
    if (!result.success) { toast.error(result.message || '删除失败'); return; }
    toast.success('联系人已删除');
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> 转账联系人</span>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1" /> 添加联系人
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {acct.contacts.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">暂无联系人</p>
          ) : (
            acct.contacts.map((c) => (
              <div key={c.id} className="border border-gray-200 rounded-lg p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-800">{c.name}</span>
                    {c.system && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">默认</Badge>}
                  </div>
                  <div className="text-[11px] font-mono text-gray-400 mt-0.5 break-all">{c.address}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <CopyableValue value={c.address} label={`复制 ${c.name} 地址`} className="text-[11px]" />
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-red-500 hover:text-red-600 hover:bg-red-50" disabled={c.system} onClick={() => handleRemove(c.id, c.system)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 添加联系人弹窗 */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>添加转账联系人</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
            <div className="space-y-1.5">
              <Label>联系人名称 <span className="text-red-500">*</span></Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="如 金融机构质押池" />
            </div>
            <div className="space-y-1.5">
              <Label>钱包地址 <span className="text-red-500">*</span></Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="0x…" className="font-mono" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleAdd}>确认添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
