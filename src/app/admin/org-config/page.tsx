'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Building2, Trash2, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import {
  getAdminOrgConfigs, useAdminOrgConfigsSignal, addAdminOrgConfigPair, removeAdminOrgConfigPair,
  ADMIN_ORG_TYPE_LABELS,
  type AdminOrgConfig, type AdminOrgType,
} from '@/lib/admin-org-config';
import { getAdminWhitelist, useAdminWhitelistSignal } from '@/lib/admin-whitelist';

/**
 * 平台管理后台 · 机构配置（V9.140，汇银联合部署清单）
 * 非银金融机构 / 仓库两类机构的配置入口：
 * ① 机构 CRUD；② 新增时同步添加白名单注册表（邮箱批量导入，orgType 按机构类型映射）；
 * ③ 四环境（dev/test/staging/prod）× 三项（1.1 仓库登录跳转 URL / 1.3 回调页面 / 第 3 项访问密钥）端点配置。
 */

const PAGE_SIZE = 10;



export default function AdminOrgConfigPage() {
  const [mounted, setMounted] = useState(false);
  const orgSignal = useAdminOrgConfigsSignal();
  const wlSignal = useAdminWhitelistSignal();
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addFiName, setAddFiName] = useState('');
  const [addWhName, setAddWhName] = useState('');
  const [addNote, setAddNote] = useState('');
  const [addFiEmails, setAddFiEmails] = useState('');
  const [addWhEmails, setAddWhEmails] = useState('');
  const [removeTarget, setRemoveTarget] = useState<AdminOrgConfig | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => setMounted(true), []);

  const orgs = useMemo(() => (mounted ? getAdminOrgConfigs() : []), [mounted, orgSignal]);
  const whitelist = useMemo(() => (mounted ? getAdminWhitelist() : []), [mounted, wlSignal]);

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return orgs.filter((o) => (!kw ? true : o.name.toLowerCase().includes(kw) || o.note.toLowerCase().includes(kw) || ADMIN_ORG_TYPE_LABELS[o.orgType].includes(kw)));
  }, [orgs, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageOrgs = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const whitelistFor = (org: AdminOrgConfig) => whitelist.filter((w) => w.belongLabel === org.name);

  const handleAdd = () => {
    const result = addAdminOrgConfigPair({
      name: addName,
      fiName: addFiName,
      warehouseName: addWhName,
      note: addNote,
      fiWhitelistEmails: addFiEmails,
      warehouseWhitelistEmails: addWhEmails,
    });
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success('机构对已创建', {
      description: `${result.fi.name}（非银金融机构）与 ${result.warehouse.name}（保税仓）已创建${result.whitelistAdded > 0 ? `，同步添加 ${result.whitelistAdded} 条白名单注册表条目` : ''}`,
    });
    setAddOpen(false);
    setAddName('');
    setAddFiName('');
    setAddWhName('');
    setAddNote('');
    setAddFiEmails('');
    setAddWhEmails('');
  };

  const handleRemove = () => {
    if (!removeTarget) return;
    const result = removeAdminOrgConfigPair(removeTarget.id);
    if (result.removed) {
      toast.success('机构对已删除', { description: `${removeTarget.name} 及其配对机构已移除（白名单条目不受影响）` });
    }
    setRemoveTarget(null);
  };

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">机构配置</h1>
        <p className="mt-1 text-sm text-gray-500">
          非银金融机构 / 仓库两类机构的配置入口：新增机构（配对创建）可同步添加白名单注册表。
        </p>
      </div>

      {/* 工具行 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="搜索机构名称 / 备注 / 类型"
            className="pl-10 h-9 w-72"
          />
        </div>
        <Button size="sm" className="bg-violet-600 hover:bg-violet-700" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> 新增机构
        </Button>
      </div>

      {/* 机构卡片列表 */}
      <div className="grid gap-4 lg:grid-cols-2">
        {pageOrgs.map((org) => {
          const wlCount = whitelistFor(org).length;
          return (
            <Card key={org.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base flex items-center gap-2 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500/10 to-purple-500/10 ring-1 ring-violet-500/25">
                      <Building2 className="h-4 w-4 text-violet-600" />
                    </span>
                    <span className="truncate">{org.name}</span>
                    <Badge className="bg-violet-50 text-violet-700 border-violet-200 shrink-0">{ADMIN_ORG_TYPE_LABELS[org.orgType]}</Badge>
                  </CardTitle>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link href={`/admin/whitelist?org=${encodeURIComponent(org.name)}`} className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground h-7 px-2.5 text-xs font-medium transition-colors">
                      <Users className="h-3 w-3 mr-1" /> 添加白名单
                    </Link>
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => setRemoveTarget(org)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {org.note && <p className="text-xs text-gray-500">{org.note}</p>}
                <div className="flex items-center gap-2 text-[10px] text-gray-400">
                  <span>
                    白名单注册表：
                    <Link href={`/admin/whitelist?org=${encodeURIComponent(org.name)}`} className="text-violet-600 hover:underline font-medium">
                      {wlCount} 条
                    </Link>
                  </span>
                  <span>·</span>
                  <span>更新于 {new Date(org.updatedAt).toLocaleDateString('zh-CN')}</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {pageOrgs.length === 0 && (
          <Card className="lg:col-span-2">
            <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
              <Building2 className="h-8 w-8 text-gray-300" />
              <p className="text-sm text-gray-500">暂无机构配置——点击右上角「新增机构」创建非银金融机构或仓库</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 分页 */}
      <div className="flex items-center justify-between text-[11px] text-gray-400">
        <span>共 {filtered.length} 家机构 · 第 {safePage}/{totalPages} 页</span>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" className="h-6 text-[10px]" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>上一页</Button>
          <Button variant="outline" size="sm" className="h-6 text-[10px]" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>下一页</Button>
        </div>
      </div>

      {/* 新增机构 Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>新增机构</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg bg-violet-50 border border-violet-200 px-3 py-2 text-xs text-violet-800">
              一次创建配对的两个机构角色：<span className="font-semibold">非银金融机构</span>（SCF 门户）与<span className="font-semibold">保税仓</span>（WMS 门户）——互为配对；访问密钥为两角色共用（配一次）。
            </div>
            <div className="space-y-1.5">
              <Label>机构主体名 <span className="text-red-500">*</span></Label>
              <Input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="如：汇银联合体" />
              <p className="text-[11px] text-gray-400">两角色默认以此为前缀命名（可分别自定义）</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>非银金融机构 · 名称</Label>
                <Input value={addFiName} onChange={(e) => setAddFiName(e.target.value)} placeholder="默认同机构主体名" />
                <Label className="text-[11px] text-gray-500 font-normal">白名单邮箱（批量，可选）</Label>
                <Textarea
                  value={addFiEmails}
                  onChange={(e) => setAddFiEmails(e.target.value)}
                  placeholder={'bank-bm@rwa.local\nbank-ac@rwa.local'}
                  className="min-h-14 font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label>保税仓 · 名称</Label>
                <Input value={addWhName} onChange={(e) => setAddWhName(e.target.value)} placeholder="默认：{主体名}（保税仓）" />
                <Label className="text-[11px] text-gray-500 font-normal">白名单邮箱（批量，可选）</Label>
                <Textarea
                  value={addWhEmails}
                  onChange={(e) => setAddWhEmails(e.target.value)}
                  placeholder={'keeper-a@wuxi-warehouse.com'}
                  className="min-h-14 font-mono text-xs"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>备注</Label>
              <Input value={addNote} onChange={(e) => setAddNote(e.target.value)} placeholder="选填" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
            <Button className="bg-violet-600 hover:bg-violet-700" onClick={handleAdd}>确认创建</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认 */}
      <AlertDialog open={removeTarget !== null} onOpenChange={(p) => !p && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除该机构配置？</AlertDialogTitle>
            <AlertDialogDescription>
              删除后 <span className="font-semibold">{removeTarget?.name}</span> 将被移除（成对删除，含其配对机构）；其名下白名单条目不受影响（白名单独立维护）。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={handleRemove}>确认删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
