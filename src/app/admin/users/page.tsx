'use client';

import { useEffect, useMemo, useState } from 'react';
import { Ban, RotateCcw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  getBannedUsers, useBannedUsersSignal, banUser, unbanUser,
  BANNED_KIND_LABELS,
} from '@/lib/admin-user-ban';
import {
  getAdminWhitelist, useAdminWhitelistSignal, setWhitelistStatus,
  WHITELIST_STATUS_LABELS, type WhitelistEntry,
} from '@/lib/admin-whitelist';
import { getOrgAccountByEmail, POSITION_LABELS, type ScfPosition } from '@/lib/scf-roles';

/**
 * 平台管理后台 · 用户管理（V9.145 修订一）
 * 与 /admin/whitelist 同款表格格式与字段（邮箱/可注册角色/机构归属/备注/状态/注册状态/添加时间/操作），
 * 但操作列只有「拉黑 / 解除拉黑」（白名单的冻结/恢复/删除仍在 whitelist 页）：
 * 拉黑 = 账户保留、操作不了（登录被拒 + 已登录强制踢登录态），并同步冻结白名单状态（拦注册）；解除同步恢复。
 * 数据源 = 白名单条目融合拉黑状态；黑名单外用户（不在白名单的已拉黑记录）单独列出。
 */

const ROLE_LABELS: Record<string, string> = {
  ops_specialist: '业务专员',
  biz_supervisor: '业务主管',
  fin_specialist: '财务专员',
  fin_manager: '财务主管',
  warehouse_keeper: '仓库管理员',
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  frozen: 'bg-amber-50 text-amber-700 border-amber-200',
};

/** 用户行 = 白名单条目 + 拉黑状态融合 */
interface UserMgmtRow extends WhitelistEntry {
  banned?: boolean;
  banReason?: string;
  bannedAt?: string;
}

export default function AdminUsersPage() {
  const [mounted, setMounted] = useState(false);
  const banSignal = useBannedUsersSignal();
  const wlSignal = useAdminWhitelistSignal();
  const [banTarget, setBanTarget] = useState<WhitelistEntry | null>(null);
  const [banReason, setBanReason] = useState('');
  const [unbanTarget, setUnbanTarget] = useState<UserMgmtRow | null>(null);

  useEffect(() => setMounted(true), []);

  const whitelist = useMemo(() => (mounted ? getAdminWhitelist() : []), [mounted, wlSignal]);
  const bans = useMemo(() => (mounted ? getBannedUsers() : []), [mounted, banSignal]);

  // 白名单条目融合拉黑状态（email 匹配）——只显示已注册用户（未注册=预注册邮箱，管理在 whitelist 页）
  const rows = useMemo<UserMgmtRow[]>(() => {
    if (!mounted) return [];
    return whitelist
      .filter((entry) => Boolean(getOrgAccountByEmail(entry.email)))
      .map((entry) => {
        const ban = bans.find((b) => b.email === entry.email);
        return {
          ...entry,
          banned: Boolean(ban),
          banReason: ban?.reason,
          bannedAt: ban?.bannedAt,
        };
      });
  }, [mounted, whitelist, bans]);

  // 黑名单外的拉黑记录（不在白名单的用户——其他渠道拉黑的）
  const orphanBans = useMemo(() => {
    if (!mounted) return [];
    const wlEmails = new Set(whitelist.map((w) => w.email));
    return bans.filter((b) => !wlEmails.has(b.email));
  }, [mounted, bans, whitelist]);

  const handleBan = () => {
    if (!banTarget) return;
    if (!banReason.trim()) {
      toast.error('请填写拉黑原因');
      return;
    }
    const result = banUser({ email: banTarget.email, kind: 'huiyin', name: banTarget.belongLabel || banTarget.email, reason: banReason });
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    // 拉黑同步冻结白名单状态（拦注册；登录态踢出已在 banUser 内完成）
    setWhitelistStatus(banTarget.id, 'frozen', { reason: `已拉黑：${banReason.trim()}` });
    toast.success('用户已拉黑', {
      description: `${banTarget.email} 账户保留、操作不了——登录被拒且已登录状态被强制踢出`,
    });
    setBanTarget(null);
    setBanReason('');
  };

  const handleUnban = () => {
    if (!unbanTarget) return;
    const ban = getBannedUsers().find((b) => b.email === unbanTarget.email);
    if (ban && unbanUser(ban.id)) {
      // 解除拉黑同步恢复白名单状态
      setWhitelistStatus(unbanTarget.id, 'active');
      toast.success('已解除拉黑', { description: `${unbanTarget.email} 恢复可登录、可操作` });
    }
    setUnbanTarget(null);
  };

  if (!mounted) return null;

  const renderRoles = (entry: WhitelistEntry) => (
    <div className="flex flex-wrap gap-1 max-w-[200px]">
      {(entry.allowedRoles && entry.allowedRoles.length > 0
        ? entry.allowedRoles.map((key) => ROLE_LABELS[key] ?? key)
        : ['全量角色']
      ).map((label) => (
        <span
          key={label}
          className={`text-[10px] border rounded px-1.5 py-0.5 whitespace-nowrap ${
            entry.allowedRoles && entry.allowedRoles.length > 0
              ? 'text-gray-600 border-gray-200 bg-gray-50'
              : 'text-slate-500 border-slate-200 bg-slate-50 italic'
          }`}
          title={entry.allowedRoles && entry.allowedRoles.length > 0 ? '后台限定的可注册角色范围' : '未限定——注册时可选机构类型全量角色'}
        >
          {label}
        </span>
      ))}
    </div>
  );

  const renderRegStatus = (email: string) => {
    const account = getOrgAccountByEmail(email);
    if (!account) return <span className="text-xs text-gray-400">未注册</span>;
    const roleLabel = account.role === 'warehouse_keeper'
      ? '仓库管理员'
      : POSITION_LABELS[account.role as ScfPosition] ?? account.role;
    return (
      <div className="flex flex-col gap-0.5">
        <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 w-fit">已注册</span>
        <span className="text-[10px] text-gray-500" title={`注册于 ${account.registeredAt ? new Date(account.registeredAt).toLocaleString('zh-CN') : '—'}`}>
          角色：{roleLabel}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">用户管理</h1>
        <p className="mt-1 text-sm text-gray-500">
          全平台**已注册**用户清单与拉黑（表格格式与字段与入驻白名单页一致，操作列仅为拉黑/解除拉黑；未注册白名单条目不在此显示，管理在入驻白名单页）：拉黑 = 账户保留、操作不了（登录被拒 + 已登录强制踢登录态），并同步冻结白名单状态；解除同步恢复。
        </p>
      </div>

      {/* 黑名单外用户（不在白名单的已拉黑记录） */}
      {orphanBans.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">黑名单（白名单外用户 · {orphanBans.length}）</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-500 border-b">
                    <th className="pb-2 font-medium">邮箱</th>
                    <th className="pb-2 font-medium">用户端</th>
                    <th className="pb-2 font-medium">拉黑原因</th>
                    <th className="pb-2 font-medium">拉黑时间</th>
                    <th className="pb-2 font-medium text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {orphanBans.map((ban) => (
                    <tr key={ban.id} className="border-b last:border-0 bg-red-50/40">
                      <td className="py-2.5 font-mono text-xs text-gray-900">{ban.email}</td>
                      <td className="py-2.5 text-xs text-gray-600 whitespace-nowrap">{BANNED_KIND_LABELS[ban.kind]}</td>
                      <td className="py-2.5 text-xs text-gray-600 max-w-[200px] truncate" title={ban.reason}>{ban.reason}</td>
                      <td className="py-2.5 text-xs text-gray-500 whitespace-nowrap">{new Date(ban.bannedAt).toLocaleString('zh-CN')}</td>
                      <td className="py-2.5 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs shrink-0"
                          onClick={() => { if (unbanUser(ban.id)) toast.success('已解除拉黑', { description: `${ban.email} 恢复可登录、可操作` }); }}
                        >
                          <RotateCcw className="h-3 w-3 mr-1" /> 解除拉黑
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 用户表（与 whitelist 页同款格式与字段；操作列=拉黑/解除拉黑） */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">用户清单（{rows.length}）</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b">
                  <th className="pb-2 font-medium">邮箱</th>
                  <th className="pb-2 font-medium">可注册角色</th>
                  <th className="pb-2 font-medium">机构归属</th>
                  <th className="pb-2 font-medium">备注</th>
                  <th className="pb-2 font-medium">状态</th>
                  <th className="pb-2 font-medium">注册状态</th>
                  <th className="pb-2 font-medium">添加时间</th>
                  <th className="pb-2 font-medium text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((entry) => (
                  <tr key={entry.id} className={`border-b last:border-0 ${entry.banned ? 'bg-red-50/40' : ''}`}>
                    <td className="py-2.5 font-mono text-xs text-gray-900">{entry.email}</td>
                    <td className="py-2.5">{renderRoles(entry)}</td>
                    <td className="py-2.5">
                      <span className="text-xs font-medium text-violet-700 bg-violet-50 border border-violet-200 rounded px-1.5 py-0.5">{entry.belongLabel}</span>
                    </td>
                    <td className="py-2.5 text-xs text-gray-500 max-w-[220px] truncate" title={entry.note}>{entry.note || '—'}</td>
                    <td className="py-2.5">
                      <div className="flex flex-col gap-0.5">
                        <span
                          className={`text-xs font-medium border rounded px-1.5 py-0.5 w-fit ${STATUS_BADGE_CLASS[entry.status]}`}
                          title={entry.statusReason ? `${WHITELIST_STATUS_LABELS[entry.status]}原因：${entry.statusReason}` : undefined}
                        >
                          {entry.banned ? '已拉黑' : WHITELIST_STATUS_LABELS[entry.status]}
                        </span>
                        {entry.status === 'frozen' && entry.frozenUntil && (
                          <span className="text-[10px] text-amber-600">
                            {new Date(entry.frozenUntil) <= new Date() ? '已到期 · 待恢复' : `${new Date(entry.frozenUntil).toLocaleString('zh-CN')} 自动恢复`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5">{renderRegStatus(entry.email)}</td>
                    <td className="py-2.5 text-xs text-gray-500">{new Date(entry.addedAt).toLocaleDateString('zh-CN')}</td>
                    <td className="py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {entry.banned ? (
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setUnbanTarget(entry)}>
                            <RotateCcw className="h-3 w-3 mr-1" /> 解除拉黑
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" className="h-7 text-xs text-red-600 hover:text-red-700" onClick={() => { setBanTarget(entry); setBanReason(''); }}>
                            <Ban className="h-3 w-3 mr-1" /> 拉黑
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-gray-400">暂无已注册用户——用户完成注册后此处显示</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 拉黑原因 Dialog */}
      <Dialog open={banTarget !== null} onOpenChange={(open) => !open && setBanTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>拉黑用户 · {banTarget?.email}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
              拉黑后账户保留、操作不了——登录被拒，已登录状态强制踢出；白名单状态同步冻结（拦注册）；解除拉黑后同步恢复。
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
            解除后 <span className="font-mono">{unbanTarget?.email}</span> 恢复可登录、可操作，白名单状态同步恢复正常。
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
