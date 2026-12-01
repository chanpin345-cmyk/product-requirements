'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Search, ShieldCheck, Snowflake, RotateCcw, Trash2, Info, Ban } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { DataPagination } from '@/components/common/data-pagination';
import { toast } from 'sonner';
import {
  getAdminWhitelist, useAdminWhitelistSignal, addWhitelistEntry, removeWhitelistEntry, setWhitelistStatus,
  WHITELIST_ORG_TYPE_LABELS, WHITELIST_STATUS_LABELS,
  type WhitelistEntry, type WhitelistOrgType, type WhitelistStatus,
} from '@/lib/admin-whitelist';
import { getAdminOperatorEmail } from '@/lib/admin-auth';
import { getOrgAccountByEmail, POSITION_LABELS, type ScfPosition } from '@/lib/scf-roles';

/**
 * 平台管理后台 · 入驻白名单管理（V9.132）
 * 非银金融机构 / 保税仓两张白名单表（中介机构预留空态），机构提供邮箱 → 后台维护：增 / 删 / 冻结 / 恢复。
 * 白名单表驱动注册白名单：active 放行注册，frozen/locked 拒绝（SCF/WMS 注册页实时校验）。
 */

const PAGE_SIZE = 10;

/** 可注册角色选项（V9.134：带职责备注——运营机构四岗位 / 保税仓仓库管理员） */
const ROLE_OPTIONS: Record<'operation_org' | 'bonded_warehouse', { key: string; label: string; desc: string }[]> = {
  operation_org: [
    { key: 'ops_specialist', label: '业务专员', desc: '质押初审 · 材料核验 · 解押核算 · 授信初审' },
    { key: 'biz_supervisor', label: '业务主管', desc: '质押复核生效 · 到期处置 · 授信复核' },
    { key: 'fin_specialist', label: '财务专员', desc: '放款初审 · 回款初审' },
    { key: 'fin_manager', label: '财务主管', desc: '放款确认 · 回款确认 · 销毁 · 钱包管理' },
  ],
  bonded_warehouse: [
    { key: 'warehouse_keeper', label: '仓库管理员', desc: '锁仓凭证上传 · 解锁仓凭证上传' },
  ],
};

/** 角色 key → 标签（白名单行内角色标签展示用） */
const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  Object.values(ROLE_OPTIONS).flat().map((r) => [r.key, r.label]),
);

const STATUS_BADGE_CLASS: Record<WhitelistStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  frozen: 'bg-amber-50 text-amber-700 border-amber-200',
};

type TabKey = 'operation_org' | 'bonded_warehouse' | 'intermediary';

/** 机构名 → 机构类型（下拉归属筛选用；未登记的机构名归 unknown） */
function orgTypeOfOrg(name: string): 'non_bank_fi' | 'warehouse' | 'unknown' {
  if (name.includes('仓') || name.includes('保税')) return 'warehouse';
  return 'non_bank_fi';
}

export default function AdminWhitelistPage() {
  const [mounted, setMounted] = useState(false);
  const wlSignal = useAdminWhitelistSignal();
  const [activeTab, setActiveTab] = useState<TabKey>('operation_org');
  /** 机构筛选（V9.141：机构配置页跳转带入 ?org=机构名，自动锁定该机构的白名单条目） */
  const [belongFilter, setBelongFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WhitelistStatus>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [addEmail, setAddEmail] = useState('');
  const [addBelong, setAddBelong] = useState('');
  // V9.143：机构归属下拉选项（机构配置页的机构清单）
  const [orgOptions, setOrgOptions] = useState<{ name: string; orgType: 'non_bank_fi' | 'warehouse' }[]>([]);
  const [addNote, setAddNote] = useState('');
  const [addRoles, setAddRoles] = useState<string[]>([]);
  const [removeTarget, setRemoveTarget] = useState<WhitelistEntry | null>(null);
  const [page, setPage] = useState(1);
  // V9.142 状态收敛：冻结限时/不限期；锁定已删（与冻结重叠）；拉黑移用户管理
  const [freezeTarget, setFreezeTarget] = useState<WhitelistEntry | null>(null);
  const [freezeDays, setFreezeDays] = useState<'3' | '7' | '30' | 'unlimited'>('7');

  // 注册账户变化（注册/重置）联动刷新：org-accounts 有独立事件 key，页面级补监听
  const [orgAccountsVersion, setOrgAccountsVersion] = useState(0);
  useEffect(() => {
    const bump = () => setOrgAccountsVersion((v) => v + 1);
    window.addEventListener('starrysea-org-accounts-changed', bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener('starrysea-org-accounts-changed', bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  useEffect(() => setMounted(true), []);

  // V9.141：URL 参数 ?org=机构名 → 自动切 Tab 并锁定机构筛选
  const searchParams = useSearchParams() ?? new URLSearchParams();
  useEffect(() => {
    if (!mounted) return;
    const org = searchParams.get('org');
    if (org) {
      setBelongFilter(org);
      // 按 org 名匹配白名单条目的 orgType 自动切 Tab
      const hit = getAdminWhitelist().find((e) => e.belongLabel === org);
      if (hit) setActiveTab(hit.orgType);
    }
  }, [mounted, searchParams]);

  const entries = useMemo(() => (mounted ? getAdminWhitelist() : []), [mounted, wlSignal, orgAccountsVersion]);

  // V9.143：机构归属下拉选项（来自机构配置 rwa_admin_org_configs）
  useEffect(() => {
    if (!mounted) return;
    try {
      const raw = localStorage.getItem('rwa_admin_org_configs');
      const parsed = raw ? JSON.parse(raw) as { _v: number; orgs: { name: string; orgType: 'non_bank_fi' | 'warehouse' }[] } : null;
      if (parsed && Array.isArray(parsed.orgs)) {
        setOrgOptions(parsed.orgs.map((o) => ({ name: o.name, orgType: o.orgType })));
      }
    } catch {
      setOrgOptions([]);
    }
  }, [mounted, wlSignal]);

  const tabEntries = useMemo(
    () => entries.filter((e) => e.orgType === activeTab),
    [entries, activeTab],
  );
  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return tabEntries
      .filter((e) => (!belongFilter ? true : e.belongLabel === belongFilter))
      .filter((e) => (statusFilter === 'all' ? true : e.status === statusFilter))
      .filter((e) => (!kw ? true : e.email.includes(kw) || e.note.toLowerCase().includes(kw) || e.belongLabel.toLowerCase().includes(kw)));
  }, [tabEntries, statusFilter, search, belongFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEntries = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const counts = useMemo(() => ({
    operation_org: entries.filter((e) => e.orgType === 'operation_org').length,
    bonded_warehouse: entries.filter((e) => e.orgType === 'bonded_warehouse').length,
    all_active: entries.filter((e) => e.status === 'active').length,
    all_frozen: entries.filter((e) => e.status === 'frozen').length,
  }), [entries]);

  const handleAdd = () => {
    const result = addWhitelistEntry({
      email: addEmail,
      orgType: activeTab === 'intermediary' ? 'intermediary' : activeTab,
      belongLabel: addBelong,
      note: addNote,
      allowedRoles: addRoles,
    });
    if (!result.ok) {
      toast.error(result.message);
      return;
    }
    toast.success('白名单已添加', { description: `${result.entry.email} 已加入${WHITELIST_ORG_TYPE_LABELS[result.entry.orgType]}白名单，该邮箱现可自助注册` });
    setAddOpen(false);
    setAddEmail('');
    setAddBelong('');
    setAddNote('');
    setAddRoles([]);
  };

  const handleFreeze = () => {
    if (!freezeTarget) return;
    const until = freezeDays === 'unlimited' ? undefined : new Date(Date.now() + Number(freezeDays) * 86400000).toISOString();
    const updated = setWhitelistStatus(freezeTarget.id, 'frozen', { frozenUntil: until });
    if (updated) {
      toast.success('已冻结', {
        description: until
          ? `${freezeTarget.email} 已冻结 ${freezeDays} 天（${new Date(until).toLocaleString('zh-CN')} 自动恢复）`
          : `${freezeTarget.email} 已冻结（不限期，需手动恢复）`,
      });
    }
    setFreezeTarget(null);
  };

  const handleRestore = (entry: WhitelistEntry) => {
    const updated = setWhitelistStatus(entry.id, 'active');
    if (updated) {
      toast.success('已恢复正常', { description: `${entry.email} 已恢复正常，可继续自助注册` });
    }
  };

  const handleRemove = () => {
    if (!removeTarget) return;
    const ok = removeWhitelistEntry(removeTarget.id);
    if (ok) toast.success('已删除', { description: `${removeTarget.email} 已移出白名单，该邮箱将无法注册` });
    setRemoveTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* 标题行 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">入驻白名单管理</h1>
        <p className="mt-1 text-sm text-gray-500">
          机构提供邮箱 → 平台维护白名单表（增 / 删 / 冻结）；active 邮箱可在对应门户自助注册；白名单只拦「注册」——已注册用户的冻结/禁用（拉黑）在用户管理操作，此处冻结仅对未注册邮箱。
        </p>
      </div>

      {/* V9.141 机构筛选提示条（机构配置页跳转带入） */}
      {belongFilter && (
        <div className="flex items-center gap-2 rounded-lg bg-violet-50 border border-violet-200 px-3 py-2 text-xs text-violet-800">
          <span>当前查看机构：</span>
          <span className="font-semibold">{belongFilter}</span>
          <span className="text-violet-600">的白名单条目（{filtered.length} 条）</span>
          <button
            onClick={() => { setBelongFilter(''); setPage(1); }}
            className="ml-auto text-violet-700 hover:text-violet-900 underline-offset-2 hover:underline font-medium"
          >
            查看全部
          </button>
        </div>
      )}

      {/* 机构类型 Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200">
        {([
          { key: 'operation_org' as const, label: `非银金融机构 ${counts.operation_org}` },
          { key: 'bonded_warehouse' as const, label: `保税仓 ${counts.bonded_warehouse}` },
          { key: 'intermediary' as const, label: '中介机构（预留）' },
        ]).map((tab) => (
          <button
            key={tab.key}
            onClick={() => { setActiveTab(tab.key); setPage(1); }}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-violet-600 text-violet-700'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'intermediary' ? (
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-3 text-center">
            <Info className="h-8 w-8 text-gray-300" />
            <p className="text-sm text-gray-500">中介机构白名单为规划中能力——数据结构已预留（orgType: 'intermediary'），后续迭代开放。</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle className="text-base">
                {WHITELIST_ORG_TYPE_LABELS[activeTab]}白名单（{filtered.length} / 共 {tabEntries.length}）
              </CardTitle>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                    placeholder="搜索邮箱 / 归属 / 备注"
                    className="pl-10 h-9 w-56"
                  />
                </div>
                <Button size="sm" className="bg-violet-600 hover:bg-violet-700" onClick={() => setAddOpen(true)}>
                  <Plus className="h-4 w-4 mr-1" /> 新增白名单
                </Button>
              </div>
            </div>
            {/* 状态筛选 chips（带计数，全表口径） */}
            <div className="mt-2 flex flex-wrap gap-2">
              {([
                { key: 'all' as const, label: `全部 ${tabEntries.length}` },
                { key: 'active' as const, label: `正常 ${counts.all_active}` },
                { key: 'frozen' as const, label: `已冻结 ${counts.all_frozen}` },
              ]).map((chip) => (
                <button
                  key={chip.key}
                  onClick={() => { setStatusFilter(chip.key); setPage(1); }}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    statusFilter === chip.key
                      ? 'bg-violet-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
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
                  {pageEntries.map((entry) => (
                    <tr key={entry.id} className="border-b last:border-0">
                      <td className="py-2.5 font-mono text-xs text-gray-900">{entry.email}</td>
                      <td className="py-2.5">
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
                      </td>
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
                            {WHITELIST_STATUS_LABELS[entry.status]}
                          </span>
                          {entry.status === 'frozen' && entry.frozenUntil && (
                            <span className="text-[10px] text-amber-600">
                              {new Date(entry.frozenUntil) <= new Date() ? '已到期 · 待恢复' : `${new Date(entry.frozenUntil).toLocaleString('zh-CN')} 自动恢复`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5">
                        {(() => {
                          const account = mounted ? getOrgAccountByEmail(entry.email) : null;
                          if (!account) {
                            return <span className="text-xs text-gray-400">未注册</span>;
                          }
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
                        })()}
                      </td>
                      <td className="py-2.5 text-xs text-gray-500">{new Date(entry.addedAt).toLocaleDateString('zh-CN')}</td>
                      <td className="py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {entry.status === 'active' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className={`h-7 text-xs ${Boolean(getOrgAccountByEmail(entry.email)) ? 'text-gray-300 cursor-not-allowed' : ''}`}
                              disabled={Boolean(getOrgAccountByEmail(entry.email))}
                              title={Boolean(getOrgAccountByEmail(entry.email))
                                ? '已注册用户不可在白名单冻结——请在用户管理页拉黑（账户保留、操作不了）'
                                : undefined}
                              onClick={() => { if (!getOrgAccountByEmail(entry.email)) { setFreezeTarget(entry); setFreezeDays('7'); } }}
                            >
                              <Snowflake className="h-3 w-3 mr-1" /> 冻结
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handleRestore(entry)}>
                              <RotateCcw className="h-3 w-3 mr-1" /> 恢复正常
                            </Button>
                          )}
                          {(() => {
                            const registered = Boolean(getOrgAccountByEmail(entry.email));
                            return (
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`h-7 text-xs ${registered ? 'text-gray-300 cursor-not-allowed' : 'text-red-600 hover:text-red-700 hover:bg-red-50'}`}
                                disabled={registered}
                                title={registered ? '已注册的白名单条目不可删除（填错场景仅限未注册条目）——如需禁用该用户请在用户管理拉黑' : undefined}
                                onClick={() => !registered && setRemoveTarget(entry)}
                              >
                                <Trash2 className="h-3 w-3 mr-1" /> 删除
                              </Button>
                            );
                          })()}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {pageEntries.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-sm text-gray-400">
                        暂无{WHITELIST_ORG_TYPE_LABELS[activeTab]}白名单记录——点击右上角「新增白名单」录入机构提供邮箱
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <DataPagination currentPage={safePage} pageSize={PAGE_SIZE} totalItems={filtered.length} onPageChange={setPage} />
          </CardContent>
        </Card>
      )}

      {/* 新增 Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>新增{activeTab === 'intermediary' ? '中介机构' : WHITELIST_ORG_TYPE_LABELS[activeTab]}白名单</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>机构用户邮箱 <span className="text-red-500">*</span></Label>
              <Input
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
                placeholder={activeTab === 'bonded_warehouse' ? 'name@wuxi-warehouse.com' : 'name@huiyin-warehouse.com'}
                className="font-mono text-sm"
              />
              <p className="text-[11px] text-gray-400">录入后该邮箱即可在对应门户白名单注册页自助注册</p>
            </div>
            <div className="space-y-1.5">
              <Label>机构归属标注</Label>
              <select
                value={addBelong}
                onChange={(e) => setAddBelong(e.target.value)}
                className="h-11 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
              >
                <option value="">默认（{activeTab === 'bonded_warehouse' ? '保税仓' : '非银金融机构'}）</option>
                {orgOptions.filter((o) => (activeTab === 'bonded_warehouse' ? o.orgType === 'warehouse' : o.orgType === 'non_bank_fi')).map((o) => (
                  <option key={o.name} value={o.name}>{o.name}</option>
                ))}
              </select>
              <p className="text-[11px] text-gray-400">下拉选择归属机构（来自「机构配置」页）；默认取机构类型名称</p>
            </div>
            <div className="space-y-1.5">
              <Label>备注</Label>
              <Textarea value={addNote} onChange={(e) => setAddNote(e.target.value)} placeholder="如：金融机构业务线（可注册运营专员/业务主管）" className="min-h-16" />
            </div>
            <div className="space-y-1.5">
              <Label>可注册机构角色</Label>
              <div className="space-y-1.5">
                {ROLE_OPTIONS[activeTab === 'bonded_warehouse' ? 'bonded_warehouse' : 'operation_org'].map((roleOpt) => {
                  const checked = addRoles.includes(roleOpt.key);
                  return (
                    <button
                      key={roleOpt.key}
                      type="button"
                      onClick={() => setAddRoles(checked ? addRoles.filter((r) => r !== roleOpt.key) : [...addRoles, roleOpt.key])}
                      className={`w-full text-left rounded-lg border-2 px-3 py-2 transition-colors ${checked ? 'border-violet-500 bg-violet-50' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`h-3.5 w-3.5 rounded-sm border flex items-center justify-center ${checked ? 'bg-violet-600 border-violet-600' : 'border-gray-300'}`}>
                          {checked && <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-white" fill="none"><path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                        </span>
                        <span className={`text-sm font-medium ${checked ? 'text-violet-800' : 'text-gray-700'}`}>{roleOpt.label}</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5 ml-6">{roleOpt.desc}</p>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-gray-400">选填——勾选后该邮箱注册时仅可选择勾选的机构角色；不勾选默认开放机构类型全量角色</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
            <Button className="bg-violet-600 hover:bg-violet-700" onClick={handleAdd}>确认添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 冻结 Dialog（V9.133 方案 2：限时到期自动恢复 / 不限期） */}
      <Dialog open={freezeTarget !== null} onOpenChange={(open) => !open && setFreezeTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>冻结白名单</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              冻结 <span className="font-mono font-semibold">{freezeTarget?.email}</span> ——冻结期间该邮箱无法注册，到期后自动恢复。
            </p>
            <div className="space-y-1.5">
              <Label>冻结期限</Label>
              <div className="grid grid-cols-4 gap-2">
                {([
                  { key: '3' as const, label: '3 天' },
                  { key: '7' as const, label: '7 天' },
                  { key: '30' as const, label: '30 天' },
                  { key: 'unlimited' as const, label: '不限期' },
                ]).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setFreezeDays(opt.key)}
                    className={`rounded-lg border-2 px-2 py-2 text-xs font-medium transition-colors ${
                      freezeDays === opt.key ? 'border-violet-500 bg-violet-50 text-violet-700' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-400">{freezeDays === 'unlimited' ? '不限期冻结需管理员手动恢复正常' : `到期后自动恢复（${new Date(Date.now() + Number(freezeDays) * 86400000).toLocaleString('zh-CN')}）`}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFreezeTarget(null)}>取消</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleFreeze}>确认冻结</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认 */}
      <AlertDialog open={removeTarget !== null} onOpenChange={(open) => !open && setRemoveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除该白名单条目？</AlertDialogTitle>
            <AlertDialogDescription>
              删除仅限未注册的白名单条目（填错场景）——删除后 <span className="font-mono font-semibold">{removeTarget?.email}</span> 将无法在对应门户自助注册；显式删空白名单后系统不会回填种子。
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
