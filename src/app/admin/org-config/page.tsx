'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Building2, Trash2, Settings2, Users, Globe } from 'lucide-react';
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
  getAdminOrgConfigs, useAdminOrgConfigsSignal, addAdminOrgConfig, removeAdminOrgConfig,
  saveAdminOrgEnvConfig, addWhitelistEmailsForOrg,
  ADMIN_ORG_TYPE_LABELS, DEPLOY_ENV_LABELS, DEPLOY_ENVS,
  type AdminOrgConfig, type AdminOrgType, type DeployEnv, type OrgEnvConfig,
} from '@/lib/admin-org-config';
import { getAdminWhitelist, useAdminWhitelistSignal } from '@/lib/admin-whitelist';

/**
 * 平台管理后台 · 机构配置（V9.140，汇银联合部署清单）
 * 非银金融机构 / 仓库两类机构的配置入口：
 * ① 机构 CRUD；② 新增时同步添加白名单注册表（邮箱批量导入，orgType 按机构类型映射）；
 * ③ 四环境（dev/test/staging/prod）× 三项（1.1 仓库登录跳转 URL / 1.3 回调页面 / 第 3 项访问密钥）端点配置。
 */

const PAGE_SIZE = 10;

/** 联合部署清单字段元数据（1.1/1.3/第 3 项来源标注） */
const ENV_FIELD_META: { key: keyof OrgEnvConfig; label: string; source: string; placeholder: string }[] = [
  { key: 'warehouseLoginUrl', label: '仓库登录跳转 URL（清单 1.1）', source: '提供方：仓库', placeholder: 'https://cds.candasupply.com:8443/' },
  { key: 'callbackPageUrl', label: '登录成功后跳转 Starrysea 的回调页面（清单 1.3）', source: '提供方：Starrysea', placeholder: 'https://dev.starrysea.io/*/auth/huiyin/callback' },
  { key: 'apiKey', label: '访问密钥 · api_key（清单第 3 项）', source: '双方约定', placeholder: 'wh-dev-key' },
  { key: 'appKey', label: '访问密钥 · app_key（清单第 3 项）', source: '双方约定', placeholder: 'S6EvZEBNHoHblapW' },
  { key: 'appSecret', label: '访问密钥 · app_secret（清单第 3 项）', source: '双方约定', placeholder: '（安全数据，线下发送）' },
];

export default function AdminOrgConfigPage() {
  const [mounted, setMounted] = useState(false);
  const orgSignal = useAdminOrgConfigsSignal();
  const wlSignal = useAdminWhitelistSignal();
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [addName, setAddName] = useState('');
  const [addType, setAddType] = useState<AdminOrgType>('non_bank_fi');
  const [addNote, setAddNote] = useState('');
  const [addEmails, setAddEmails] = useState('');
  const [envEditOrg, setEnvEditOrg] = useState<AdminOrgConfig | null>(null);
  const [envTab, setEnvTab] = useState<DeployEnv>('dev');
  const [envDraft, setEnvDraft] = useState<OrgEnvConfig>(ENV_FIELD_META.reduce((acc, f) => ({ ...acc, [f.key]: '' }), {}) as OrgEnvConfig);
  const [removeTarget, setRemoveTarget] = useState<AdminOrgConfig | null>(null);
  const [emailsOrg, setEmailsOrg] = useState<AdminOrgConfig | null>(null);
  const [emailsInput, setEmailsInput] = useState('');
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
    const result = addAdminOrgConfig({
      name: addName,
      orgType: addType,
      note: addNote,
      whitelistEmails: addEmails,
    });
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success('机构已创建', {
      description: result.whitelistAdded > 0
        ? `${result.org.name} 已创建，同步添加 ${result.whitelistAdded} 条白名单注册表条目`
        : `${result.org.name} 已创建（未添加白名单邮箱）`,
    });
    setAddOpen(false);
    setAddName('');
    setAddType('non_bank_fi');
    setAddNote('');
    setAddEmails('');
  };

  const openEnvEdit = (org: AdminOrgConfig) => {
    setEnvEditOrg(org);
    setEnvTab('dev');
    setEnvDraft({ ...org.envs.dev });
  };

  const handleEnvSave = () => {
    if (!envEditOrg) return;
    const updated = saveAdminOrgEnvConfig(envEditOrg.id, envTab, envDraft);
    if (updated) {
      toast.success('端点配置已保存', { description: `${envEditOrg.name} · ${DEPLOY_ENV_LABELS[envTab]} 已更新` });
      setEnvEditOrg(updated);
    }
  };

  const handleRemove = () => {
    if (!removeTarget) return;
    if (removeAdminOrgConfig(` ${removeTarget.id}`.trim())) {
      toast.success('机构已删除', { description: `${removeTarget.name} 已移除（其白名单条目不受影响）` });
    }
    setRemoveTarget(null);
  };

  const handleAddEmails = () => {
    if (!emailsOrg) return;
    const result = addWhitelistEmailsForOrg(emailsOrg.id, emailsInput);
    if (result) {
      toast.success('白名单已更新', { description: `添加 ${result.added} 条${result.skipped > 0 ? `，跳过 ${result.skipped} 条（重复/格式）` : ''}` });
    }
    setEmailsOrg(null);
    setEmailsInput('');
  };

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">机构配置</h1>
        <p className="mt-1 text-sm text-gray-500">
          非银金融机构 / 仓库两类机构的配置入口：新增机构可同步添加白名单注册表；按开发/测试/预生产/生产四环境配置仓库登录跳转 URL（1.1）、登录成功回调页面（1.3）与访问密钥（第 3 项）。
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
                    <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => openEnvEdit(org)}>
                      <Settings2 className="h-3 w-3 mr-1" /> 端点与密钥
                    </Button>
                    <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => { setEmailsOrg(org); setEmailsInput(''); }}>
                      <Users className="h-3 w-3 mr-1" /> 添加白名单
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => setRemoveTarget(org)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {org.note && <p className="text-xs text-gray-500">{org.note}</p>}
                {/* 端点配置状态摘要（四环境 × 1.1/1.3/密钥） */}
                <div className="rounded-lg border bg-gray-50/60 px-3 py-2 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-600">
                    <Globe className="h-3 w-3" /> 端点与密钥（四环境 × 1.1/1.3/密钥）
                  </div>
                  <div className="flex flex-wrap gap-1.5 items-center">
                    {DEPLOY_ENVS.map((env) => {
                      const cfg = org.envs[env];
                      const filled = Boolean(cfg.warehouseLoginUrl || cfg.callbackPageUrl || cfg.apiKey || cfg.appKey || cfg.appSecret);
                      return (
                        <span
                          key={env}
                          className={`text-[10px] border rounded px-1.5 py-0.5 ${filled ? 'text-emerald-700 border-emerald-200 bg-emerald-50' : 'text-gray-400 border-gray-200'}`}
                        >
                          {env}: {filled ? '已配置' : '未配置'}
                        </span>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-gray-400">
                    <span>白名单注册表：{wlCount} 条</span>
                    <span>·</span>
                    <span>更新于 {new Date(org.updatedAt).toLocaleDateString('zh-CN')}</span>
                  </div>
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
            <div className="space-y-1.5">
              <Label>机构类型 <span className="text-red-500">*</span></Label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { key: 'non_bank_fi' as const, label: '非银金融机构', desc: 'SCF 门户 · 注册 org key「huiyin」' },
                  { key: 'warehouse' as const, label: '仓库', desc: 'WMS 门户 · 注册 org key「wms」' },
                ]).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setAddType(opt.key)}
                    className={`text-left rounded-lg border-2 px-3 py-2 transition-colors ${addType === opt.key ? 'border-violet-500 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}
                  >
                    <div className="text-sm font-medium text-gray-800">{opt.label}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>机构名称 <span className="text-red-500">*</span></Label>
              <Input value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="如：汇银金融 / 金融机构南通仓" />
            </div>
            <div className="space-y-1.5">
              <Label>白名单邮箱（批量，可选）</Label>
              <Textarea
                value={addEmails}
                onChange={(e) => setAddEmails(e.target.value)}
                placeholder={'如：bank-bm@rwa.local\nbank-ac@rwa.local（逗号/换行分隔）'}
                className="min-h-16 font-mono text-xs"
              />
              <p className="text-[11px] text-gray-400">选填——录入后同步添加到白名单注册表（机构归属=机构名，orgType 按机构类型映射），该邮箱即可在对应门户自助注册</p>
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

      {/* 端点与密钥配置 Dialog（四环境 Tab × 1.1/1.3/第 3 项） */}
      <Dialog open={envEditOrg !== null} onOpenChange={(open) => !open && setEnvEditOrg(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-violet-600" />
              端点与密钥 · {envEditOrg?.name}
            </DialogTitle>
          </DialogHeader>
          {/* 四环境 Tab */}
          <div className="flex items-center gap-2 border-b border-gray-200">
            {DEPLOY_ENVS.map((env) => (
              <button
                key={env}
                onClick={() => { setEnvTab(env); setEnvDraft({ ...envEditOrg!.envs[env] }); }}
                className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                  envTab === env ? 'border-violet-600 text-violet-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {DEPLOY_ENV_LABELS[env]}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {ENV_FIELD_META.map((field) => (
              <div className="space-y-1.5" key={field.key}>
                <Label className="flex items-center justify-between">
                  <span>{field.label}</span>
                  <span className="text-[10px] text-gray-400 font-normal">{field.source}</span>
                </Label>
                <Input
                  value={envDraft[field.key]}
                  onChange={(e) => setEnvDraft({ ...envDraft, [field.key]: e.target.value })}
                  placeholder={field.placeholder}
                  className="font-mono text-xs"
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEnvEditOrg(null)}>取消</Button>
            <Button className="bg-violet-600 hover:bg-violet-700" onClick={handleEnvSave}>保存当前环境配置</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 机构添加白名单 Dialog */}
      <Dialog open={emailsOrg !== null} onOpenChange={(open) => !open && setEmailsOrg(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>添加白名单 · {emailsOrg?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-gray-500">批量添加该机构的白名单注册表条目（orgType 按机构类型映射，机构归属=机构名）</p>
            <Textarea
              value={emailsInput}
              onChange={(e) => setEmailsInput(e.target.value)}
              placeholder={'bank-bm@rwa.local\nbank-ac-sup@rwa.local（逗号/换行分隔）'}
              className="min-h-24 font-mono text-xs"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailsOrg(null)}>取消</Button>
            <Button className="bg-violet-600 hover:bg-violet-700" onClick={handleAddEmails}>确认添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认 */}
      <AlertDialog open={removeTarget !== null} onOpenChange={(p) => !p && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除该机构配置？</AlertDialogTitle>
            <AlertDialogDescription>
              删除后 <span className="font-semibold">{removeTarget?.name}</span> 的端点与密钥配置将一并移除；其名下白名单条目不受影响（白名单独立维护）。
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
