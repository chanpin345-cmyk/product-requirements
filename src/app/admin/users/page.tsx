'use client';

import { useEffect, useMemo, useState } from 'react';
import { Ban, RotateCcw, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  getPlatformUsers, getBannedUsers, useBannedUsersSignal, banUser, unbanUser,
  BANNED_KIND_LABELS,
  type PlatformUserRow,
} from '@/lib/admin-user-ban';

/**
 * 平台管理后台 · 用户管理（V9.142）
 * 全平台用户（C 端商户 / B 端机构岗位）清单与拉黑：账户保留、操作不了（登录被拒 + 已登录强制踢出）。
 * 与白名单分工——白名单只拦「注册」；已注册用户的禁用（拉黑）在本页。
 */
export default function AdminUsersPage() {
  const [mounted, setMounted] = useState(false);
  const banSignal = useBannedUsersSignal();
  const [banTarget, setBanTarget] = useState<PlatformUserRow | null>(null);
  const [banReason, setBanReason] = useState('');
  const [unbanTarget, setUnbanTarget] = useState<PlatformUserRow | null>(null);

  useEffect(() => setMounted(true), []);

  const users = useMemo(() => (mounted ? getPlatformUsers() : []), [mounted, banSignal]);
  const bans = useMemo(() => (mounted ? getBannedUsers() : []), [mounted, banSignal]);

  const handleBan = () => {
    if (!banTarget) return;
    if (!banReason.trim()) {
      toast.error('请填写拉黑原因');
      return;
    }
    const result = banUser({ email: banTarget.email, kind: banTarget.kind, name: banTarget.name, reason: banReason });
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success('用户已拉黑', {
      description: `${result.ban.name}（${result.ban.email}）账户保留、操作不了——登录被拒且已登录状态被强制踢出`,
    });
    setBanTarget(null);
    setBanReason('');
  };

  const handleUnban = () => {
    if (!unbanTarget) return;
    const ban = getBannedUsers().find((b) => b.email === unbanTarget.email);
    if (ban && unbanUser(ban.id)) {
      toast.success('已解除拉黑', { description: `${unbanTarget.name}（${unbanTarget.email}）恢复可登录、可操作` });
    }
    setUnbanTarget(null);
  };

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">用户管理</h1>
        <p className="mt-1 text-sm text-gray-500">
          全平台用户（C 端商户 / B 端机构）清单与拉黑：账户保留、操作不了（登录被拒 + 已登录强制踢出）。与白名单分工——白名单只拦「注册」，已注册用户的禁用在此操作。
        </p>
      </div>

      {/* 黑名单列表 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">黑名单（{bans.length}）</CardTitle>
        </CardHeader>
        <CardContent>
          {bans.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-400">暂无拉黑用户</div>
          ) : (
            <div className="space-y-2">
              {bans.map((ban) => (
                <div key={ban.id} className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/60 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-gray-900 truncate">{ban.name}</span>
                      <span className="font-mono text-xs text-gray-500">{ban.email}</span>
                      <span className="text-[10px] border rounded px-1.5 py-0.5 bg-red-50 text-red-700 border-red-200">{BANNED_KIND_LABELS[ban.kind]}</span>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">拉黑原因：{ban.reason} · {new Date(ban.bannedAt).toLocaleString('zh-CN')} · 操作人 {ban.bannedBy}</div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs shrink-0"
                    onClick={() => setUnbanTarget({ email: ban.email, name: ban.name, kind: ban.kind, address: null, banned: true, banReason: ban.reason })}
                  >
                    <RotateCcw className="h-3 w-3 mr-1" /> 解除拉黑
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 平台用户清单 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">平台用户（{users.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {users.map((user) => (
            <div key={user.email} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-gray-900 truncate">{user.name}</span>
                  <span className="font-mono text-xs text-gray-500">{user.email}</span>
                  <span className="text-[10px] border rounded px-1.5 py-0.5 bg-gray-50 text-gray-600 border-gray-200">{BANNED_KIND_LABELS[user.kind]}</span>
                  {user.banned && <span className="text-[10px] border rounded px-1.5 py-0.5 bg-red-50 text-red-700 border-red-200">已拉黑</span>}
                </div>
                <div className="font-mono text-[10px] text-gray-400 mt-0.5 truncate">{user.address || '—'}</div>
                {user.banned && <div className="text-[11px] text-red-600 mt-0.5">拉黑原因：{user.banReason}</div>}
              </div>
              {user.banned ? (
                <Button variant="outline" size="sm" className="h-7 text-xs shrink-0" onClick={() => setUnbanTarget(user)}>
                  <RotateCcw className="h-3 w-3 mr-1" /> 解除拉黑
                </Button>
              ) : (
                <Button variant="outline" size="sm" className="h-7 text-xs text-red-600 hover:text-red-700 shrink-0" onClick={() => { setBanTarget(user); setBanReason(''); }}>
                  <Ban className="h-3 w-3 mr-1" /> 拉黑
                </Button>
              )}
            </div>
          ))}
          {users.length === 0 && (
            <div className="py-8 text-center text-sm text-gray-400">暂无平台用户（钱包未激活）</div>
          )}
        </CardContent>
      </Card>

      {/* 拉黑原因 Dialog */}
      <Dialog open={banTarget !== null} onOpenChange={(open) => !open && setBanTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>拉黑用户 · {banTarget?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
              拉黑后账户保留、操作不了——登录被拒，已登录状态强制踢出；解除拉黑后恢复。
            </div>
            <div className="space-y-1.5">
              <Label>拉黑原因 <span className="text-red-500">*</span></Label>
              <Textarea value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder="如：确认违规操作" className="min-h-16" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBanTarget(null)}>取消</Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={handleBan}>确认拉黑</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 解除拉黑确认 */}
      <Dialog open={unbanTarget !== null} onOpenChange={(open) => !open && setUnbanTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>确认解除拉黑？</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            解除后 <span className="font-semibold">{unbanTarget?.name}</span>（<span className="font-mono">{unbanTarget?.email}</span>）恢复可登录、可操作。
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUnbanTarget(null)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleUnban}>确认解除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
