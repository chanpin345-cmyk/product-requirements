'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Shield,
  Users,
  Globe,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Info,
  Settings,
  FileText,
  Lock,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui/empty';
import { Separator } from '@/components/ui/separator';

// =============== 配置数据 ===============
const KYC_LEVELS = [
  { value: 'L1', label: 'L1 基础认证', desc: '姓名、身份证、银行卡', color: 'bg-[rgb(238,253,246)] border-[rgb(32,221,164)]/40 text-[rgb(16,120,90)]' },
  { value: 'L2', label: 'L2 增强认证', desc: 'L1 + 视频认证 + 财务证明', color: 'bg-purple-50 border-purple-200 text-purple-700' },
  { value: 'L3', label: 'L3 机构认证', desc: 'L2 + 营业执照 + 法人授权', color: 'bg-amber-50 border-amber-200 text-amber-700' },
];

const INVESTOR_TYPES = [
  { value: 'retail', label: '普通投资者', desc: '个人散户，无资产证明要求' },
  { value: 'professional', label: '专业投资者', desc: '持有专业投资者资格证书' },
  { value: 'institutional', label: '机构投资者', desc: '基金、银行、保险公司等' },
];

const RISK_LEVELS = [
  { value: 1, label: 'R1', desc: '保守型', color: 'bg-green-100 border-green-300 text-green-700' },
  { value: 2, label: 'R2', desc: '稳健型', color: 'bg-emerald-100 border-emerald-300 text-emerald-700' },
  { value: 3, label: 'R3', desc: '平衡型', color: 'bg-yellow-100 border-yellow-300 text-yellow-700' },
  { value: 4, label: 'R4', desc: '进取型', color: 'bg-orange-100 border-orange-300 text-orange-700' },
  { value: 5, label: 'R5', desc: '激进型', color: 'bg-red-100 border-red-300 text-red-700' },
];

const COMMON_COUNTRIES = ['中国', '美国', '新加坡', '中国香港', '日本', '英国', '德国', '韩国', '阿联酋', '瑞士'];

const PLUGGABLE_MODULES = [
  {
    id: 'accredited_investor',
    name: '合格投资者认证',
    nameEn: 'Accredited Investor',
    desc: '验证投资者是否满足SEC合格投资者标准（年收入>$200k或净资产>$1M）',
    tag: 'SEC Reg D',
    status: 'available',
    icon: Shield,
  },
  {
    id: 'transfer_restriction',
    name: '转让限制规则',
    nameEn: 'Transfer Restriction',
    desc: '限制代币在特定时间段内不可转让（Lock-up Period）',
    tag: '锁定期',
    status: 'available',
    icon: Lock,
  },
  {
    id: 'tax_reporting',
    name: '税务报告模块',
    nameEn: 'Tax Reporting',
    desc: '自动生成1099表、W-8BEN表，支持税务申报',
    tag: '美国税务',
    status: 'available',
    icon: FileText,
  },
  {
    id: 'eu_mifid',
    name: 'EU MiFID II',
    nameEn: 'EU MiFID II',
    desc: '符合欧盟金融工具市场指令，包括适当性评估',
    tag: '欧盟监管',
    status: 'coming_soon',
    icon: Globe,
  },
];

interface BlacklistItem {
  id: string;
  type: 'wallet' | 'passport' | 'name' | 'email';
  identifier: string;
  reason: string;
}

const TYPE_LABELS = {
  wallet: '钱包地址',
  passport: '护照号',
  name: '姓名',
  email: '邮箱',
};

// =============== 主页面 ===============
export default function ComplianceConfigPrototype() {
  // Module A
  const [kycLevel, setKycLevel] = useState<string>('L2');
  const [nationalityMode, setNationalityMode] = useState<'whitelist' | 'blacklist'>('whitelist');
  const [nationalityList, setNationalityList] = useState<string[]>(['中国', '新加坡']);
  const [newCountry, setNewCountry] = useState('');
  const [investorTypes, setInvestorTypes] = useState<string[]>(['professional']);
  const [riskLevel, setRiskLevel] = useState<number>(3);

  // Module B
  const [minSubscription, setMinSubscription] = useState('10000');
  const [maxSubscription, setMaxSubscription] = useState('500000');
  const [maxHolding, setMaxHolding] = useState('5000000');
  const [maxInvestors, setMaxInvestors] = useState('200');

  // Module C
  const [amlEnabled, setAmlEnabled] = useState(true);
  const [ofacEnabled, setOfacEnabled] = useState(true);
  const [blacklist, setBlacklist] = useState<BlacklistItem[]>([
    { id: '1', type: 'wallet', identifier: '0x742d...8f3a', reason: '历史AML可疑交易' },
    { id: '2', type: 'passport', identifier: 'E12345678', reason: '司法部调查中' },
  ]);
  const [showAddBlacklist, setShowAddBlacklist] = useState(false);
  const [newBlacklistType, setNewBlacklistType] = useState<BlacklistItem['type']>('wallet');
  const [newBlacklistId, setNewBlacklistId] = useState('');
  const [newBlacklistReason, setNewBlacklistReason] = useState('');

  // Module D
  const [enabledModules, setEnabledModules] = useState<string[]>(['accredited_investor']);

  // 测试模拟
  const [showSimulator, setShowSimulator] = useState(false);

  const toggleInvestorType = (t: string) => {
    setInvestorTypes(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]);
  };

  const addCountry = (c?: string) => {
    const country = (c ?? newCountry).trim();
    if (country && !nationalityList.includes(country)) {
      setNationalityList([...nationalityList, country]);
      setNewCountry('');
    }
  };

  const removeCountry = (c: string) => {
    setNationalityList(nationalityList.filter(x => x !== c));
  };

  const addBlacklistItem = () => {
    if (newBlacklistId.trim() && newBlacklistReason.trim()) {
      setBlacklist([...blacklist, {
        id: Date.now().toString(),
        type: newBlacklistType,
        identifier: newBlacklistId.trim(),
        reason: newBlacklistReason.trim(),
      }]);
      setNewBlacklistId('');
      setNewBlacklistReason('');
      setShowAddBlacklist(false);
    }
  };

  const removeBlacklistItem = (id: string) => {
    setBlacklist(blacklist.filter(x => x.id !== id));
  };

  const toggleModule = (id: string) => {
    setEnabledModules(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <div className="min-h-screen bg-slate-100/80">
      {/* Header - 参考设计稿的头栏风格 */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/70 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/issuer/assets/new" className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold text-slate-900">合规配置</h1>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 bg-blue-50 text-blue-700 border-blue-200">交互原型</Badge>
              </div>
              <p className="text-[11px] text-slate-500">资产发行 · 第 3 步 / 共 5 步</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="outline" size="sm" onClick={() => setShowSimulator(!showSimulator)} className="h-8 text-xs gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {showSimulator ? '关闭模拟' : '申购模拟'}
            </Button>
            <Button size="sm" className="h-8 text-xs shadow-sm">保存并继续</Button>
          </div>
        </div>
      </header>

      {/* 进度步骤 — 紧凑型 */}
      <div className="max-w-7xl mx-auto px-6 pt-5">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          {[
            { num: 1, label: '基础信息', done: true },
            { num: 2, label: '经济参数', done: true },
            { num: 3, label: '合规配置', done: false, active: true },
            { num: 4, label: '材料上传', done: false },
            { num: 5, label: '预览提交', done: false },
          ].map((s, i) => (
            <div key={s.num} className="flex items-center flex-1">
              <div className="flex flex-col items-center">
                <div className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold transition-all',
                  s.active ? 'bg-[#0fdac6] text-white ring-2 ring-[#0fdac6]/30 ring-offset-1' :
                  s.done ? 'bg-[#0fdac6] text-white' :
                  'bg-slate-200/60 text-slate-400'
                )}>
                  {s.done ? <CheckCircle2 className="w-4 h-4" /> : s.num}
                </div>
                <span className={cn(
                  'mt-1 text-[10px] font-medium',
                  s.active ? 'text-[#0a9e8e]' : s.done ? 'text-[#0a9e8e]' : 'text-slate-400'
                )}>
                  {s.label}
                </span>
              </div>
              {i < 4 && (
                <div className={cn(
                  'flex-1 h-px mx-2',
                  s.done ? 'bg-[#0fdac6]' : 'bg-slate-200'
                )} />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
        {/* 左侧：配置区 */}
        <div className="space-y-6">
          {/* ============ 模块A：投资者准入 ============ */}
          <Card className="border-slate-200/70 shadow-sm overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-[#0fdac6] to-[#0a9e8e]" />
            <CardHeader className="border-b border-slate-100 bg-[rgb(238,253,246)]/60 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm font-semibold">模块 A · 投资者准入规则</CardTitle>
                    <Badge className="bg-red-50 text-red-600 border-red-200 hover:bg-red-50 text-[10px] px-1.5 py-0 h-4">必填 P0</Badge>
                  </div>
                  <CardDescription className="text-[11px] mt-0.5">
                    定义哪些投资者可以申购该资产 · 基于KYC等级、国籍、类型和风险等级
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-7">
              {/* KYC等级 */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <Label className="text-sm font-medium text-slate-700">KYC 等级要求</Label>
                  <span className="text-[11px] text-slate-400">当前：<span className="font-semibold text-slate-600">{kycLevel}</span></span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {KYC_LEVELS.map(level => (
                    <button
                      key={level.value}
                      type="button"
                      onClick={() => setKycLevel(level.value)}
                      className={cn(
                        "relative text-left p-3.5 rounded-lg border-2 transition-all duration-200",
                        kycLevel === level.value
                          ? `${level.color} shadow-sm ring-1 ring-black/5`
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm'
                      )}
                    >
                      {kycLevel === level.value && (
                        <CheckCircle2 className="absolute top-2 right-2 w-3.5 h-3.5" />
                      )}
                      <div className="font-semibold text-sm mb-1">{level.label}</div>
                      <div className={cn("text-[11px] leading-snug", kycLevel === level.value ? '' : 'text-slate-500')}>
                        {level.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 国籍限制 */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <Label className="text-sm font-medium text-slate-700">国籍限制</Label>
                  <div className="flex gap-1 bg-slate-100 rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => setNationalityMode('whitelist')}
                      className={cn(
                        "px-2.5 py-1 rounded text-[11px] font-medium transition-all",
                        nationalityMode === 'whitelist' ? 'bg-white text-[#0a9e8e] shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      )}
                    >
                      白名单
                    </button>
                    <button
                      type="button"
                      onClick={() => setNationalityMode('blacklist')}
                      className={cn(
                        "px-2.5 py-1 rounded text-[11px] font-medium transition-all",
                        nationalityMode === 'blacklist' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      )}
                    >
                      黑名单
                    </button>
                  </div>
                </div>
                <div className={cn(
                  "p-3 rounded-lg border border-dashed transition-colors",
                  nationalityMode === 'whitelist' ? 'bg-[rgb(238,253,246)] border-[rgb(32,221,164)]/40' : 'bg-red-50/40 border-red-200'
                )}>
                  <div className="flex flex-wrap gap-1.5 mb-3 min-h-[28px]">
                    {nationalityList.map(c => (
                      <span key={c} className={cn(
                        "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium",
                        nationalityMode === 'whitelist' ? 'bg-[rgb(32,221,164)]/10 text-[rgb(16,120,90)]' : 'bg-red-100 text-red-700'
                      )}>
                        {c}
                        <button onClick={() => removeCountry(c)} className={cn(
                          "rounded-sm transition-colors",
                          nationalityMode === 'whitelist' ? 'hover:bg-[rgb(32,221,164)]/20' : 'hover:bg-red-200'
                        )}>
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    {nationalityList.length === 0 && (
                      <span className="text-[11px] text-slate-400 italic">尚未添加国家/地区</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      value={newCountry}
                      onChange={e => setNewCountry(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCountry())}
                      placeholder="输入国家名称..."
                      className="h-8 text-xs bg-white"
                    />
                    <Button size="sm" variant="outline" onClick={() => addCountry()} className="h-8 text-xs shrink-0">
                      添加
                    </Button>
                  </div>
                  <div className="mt-2.5">
                    <div className="text-[11px] text-slate-500 mb-1.5">快速添加：</div>
                    <div className="flex flex-wrap gap-1.5">
                      {COMMON_COUNTRIES.filter(c => !nationalityList.includes(c)).map(c => (
                        <button
                          key={c}
                          onClick={() => addCountry(c)}
                          className="text-[11px] px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 transition-colors"
                        >
                          + {c}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 投资者类型 */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <Label className="text-sm font-medium text-slate-700">投资者类型</Label>
                  <span className="text-xs text-slate-500">多选 · 已选 {investorTypes.length} 项</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {INVESTOR_TYPES.map(t => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => toggleInvestorType(t.value)}
                      className={cn(
                        "relative text-left p-3.5 rounded-lg border-2 transition-all",
                        investorTypes.includes(t.value)
                          ? 'border-indigo-400 bg-indigo-50/60 text-indigo-900 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      )}
                    >
                      {investorTypes.includes(t.value) && (
                        <CheckCircle2 className="absolute top-2 right-2 w-4 h-4 text-indigo-600" />
                      )}
                      <div className="font-semibold text-sm mb-1">{t.label}</div>
                      <div className="text-xs text-slate-500">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 风险等级 — 改进版 */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-sm font-medium text-slate-700">最低风险承受能力</Label>
                  <span className="text-xs text-slate-500">
                    要求：{RISK_LEVELS.find(r => r.value === riskLevel)?.label} {RISK_LEVELS.find(r => r.value === riskLevel)?.desc} 及以上
                  </span>
                </div>
                <div className="relative">
                  {/* 渐变背景条 */}
                  <div className="absolute top-1/2 left-0 right-0 h-2 -translate-y-1/2 rounded-full bg-gradient-to-r from-green-300 via-yellow-300 via-orange-300 to-red-300 opacity-60" />
                  <div className="relative grid grid-cols-5 gap-2">
                    {RISK_LEVELS.map(r => {
                      const isSelected = riskLevel === r.value;
                      const isBelow = r.value < riskLevel;
                      return (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => setRiskLevel(r.value)}
                          className={cn(
                            "relative flex flex-col items-center p-4 rounded-xl border-2 transition-all duration-200",
                            isSelected
                              ? `${r.color} border-current shadow-lg scale-[1.05] z-10`
                              : isBelow
                                ? 'bg-white border-slate-200 opacity-60 hover:opacity-80'
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm'
                          )}
                        >
                          {isSelected && (
                            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                              <div className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold shadow-sm whitespace-nowrap">
                                最低要求
                              </div>
                            </div>
                          )}
                          <div className="font-bold text-base mt-1">{r.label}</div>
                          <div className={cn(
                            "text-[11px] mt-0.5 font-medium",
                            isSelected ? '' : 'text-slate-500'
                          )}>
                            {r.desc}
                          </div>
                          {/* 选中指示条 */}
                          <div className={cn(
                            "mt-2 h-1 w-full rounded-full transition-all",
                            isSelected ? RISK_LEVELS.find(rl => rl.value === riskLevel)?.color.split(' ')[0] || 'bg-blue-500' : 'bg-transparent'
                          )} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ============ 模块B：持仓限制 ============ */}
          <Card className="border-slate-200/80 shadow-sm overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-amber-500 to-amber-400" />
            <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-amber-50/40 to-transparent pb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm font-semibold">模块 B · 持仓/申购数量限制</CardTitle>
                    <Badge className="bg-red-50 text-red-600 border-red-200 hover:bg-red-50 text-[10px] px-1.5 py-0 h-4">必填 P0</Badge>
                  </div>
                  <CardDescription className="text-[11px] mt-0.5">
                    设置申购金额上下限和持仓上限 · 防止资产规模失控和单一投资者过度集中
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <Label className="text-sm font-medium text-slate-700">
                    最小申购金额 <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative mt-2">
                    <Input
                      type="number"
                      value={minSubscription}
                      onChange={e => setMinSubscription(e.target.value)}
                      placeholder="1000"
                      className="pr-16"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">USDT</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">建议：货币基金 $1,000，股权基金 $10,000</p>
                </div>

                <div>
                  <Label className="text-sm font-medium text-slate-700">
                    最大申购金额 <span className="text-slate-400 text-xs font-normal">（可选）</span>
                  </Label>
                  <div className="relative mt-2">
                    <Input
                      type="number"
                      value={maxSubscription}
                      onChange={e => setMaxSubscription(e.target.value)}
                      placeholder="留空 = 无限制"
                      className="pr-16"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">USDT</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">防止单次大额申购影响 NAV</p>
                </div>

                <div>
                  <Label className="text-sm font-medium text-slate-700">
                    单投资者最大持仓 <span className="text-slate-400 text-xs font-normal">（可选）</span>
                  </Label>
                  <div className="relative mt-2">
                    <Input
                      type="number"
                      value={maxHolding}
                      onChange={e => setMaxHolding(e.target.value)}
                      placeholder="留空 = 无限制"
                      className="pr-16"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">USDT</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">建议不超过总规模 20%</p>
                </div>

                <div>
                  <Label className="text-sm font-medium text-slate-700">
                    投资者人数上限 <span className="text-slate-400 text-xs font-normal">（可选）</span>
                  </Label>
                  <div className="relative mt-2">
                    <Input
                      type="number"
                      value={maxInvestors}
                      onChange={e => setMaxInvestors(e.target.value)}
                      placeholder="留空 = 无限制"
                      className="pr-12"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400">人</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">SEC Reg D 私募基金 &lt; 100 人</p>
                </div>
              </div>

              {/* 实时计算预览 */}
              <div className="rounded-lg border border-[rgb(32,221,164)]/30 bg-[rgb(238,253,246)] p-4">
                <div className="flex items-start gap-3">
                  <Info className="w-4 h-4 text-[rgb(32,221,164)] mt-0.5 shrink-0" />
                  <div className="flex-1 text-xs space-y-1.5">
                    <div className="font-medium text-[rgb(16,120,90)]">配置预览</div>
                    <div className="text-[rgb(16,120,90)]/80">
                      • 单次申购范围：<span className="font-mono font-semibold">${Number(minSubscription || 0).toLocaleString()} - ${Number(maxSubscription || 0).toLocaleString()}</span>
                    </div>
                    <div className="text-[rgb(16,120,90)]/80">
                      • 单投资者持仓上限：<span className="font-mono font-semibold">${Number(maxHolding || 0).toLocaleString()}</span>
                    </div>
                    <div className="text-[rgb(16,120,90)]/80">
                      • 理论最大资产规模：<span className="font-mono font-semibold">${(Number(maxHolding || 0) * Number(maxInvestors || 0)).toLocaleString()}</span>
                      <span className="text-[rgb(16,120,90)]/60"> ({Number(maxHolding || 0) >= 1000000 ? `$${(Number(maxHolding) / 1000000).toFixed(0)}M` : ''} × {maxInvestors}人)</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ============ 模块C：黑名单管理 ============ */}
          <Card className="border-slate-200/80 shadow-sm overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-red-500 to-red-400" />
            <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-red-50/40 to-transparent pb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm font-semibold">模块 C · 黑名单管理</CardTitle>
                    <Badge className="bg-red-50 text-red-600 border-red-200 hover:bg-red-50 text-[10px] px-1.5 py-0 h-4">必填 P0</Badge>
                  </div>
                  <CardDescription className="text-[11px] mt-0.5">
                    自动拦截高风险投资者 · AML反洗钱、OFAC制裁、自定义黑名单
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              {/* AML / OFAC */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-start justify-between p-4 rounded-lg border border-[rgb(32,221,164)]/20 bg-[rgb(238,253,246)]">
                  <div className="flex-1 mr-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#0fdac6]"></div>
                      <div className="font-medium text-sm text-slate-800">AML 反洗钱筛查</div>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      数据源：Chainalysis、Elliptic、TRM Labs
                      <br/>实时检查钱包地址洗钱关联
                    </p>
                  </div>
                  <Switch checked={amlEnabled} onCheckedChange={setAmlEnabled} />
                </div>
                <div className="flex items-start justify-between p-4 rounded-lg border border-[rgb(32,221,164)]/20 bg-[rgb(238,253,246)]">
                  <div className="flex-1 mr-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#0fdac6]"></div>
                      <div className="font-medium text-sm text-slate-800">OFAC 制裁名单筛查</div>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      数据源：美国财政部 SDN List
                      <br/>每日同步最新制裁名单
                    </p>
                  </div>
                  <Switch checked={ofacEnabled} onCheckedChange={setOfacEnabled} />
                </div>
              </div>

              {/* 自定义黑名单 */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <Label className="text-sm font-medium text-slate-700">自定义黑名单</Label>
                    <p className="text-xs text-slate-500 mt-0.5">手动添加特定地址/身份标识</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setShowAddBlacklist(true)}>
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    添加条目
                  </Button>
                </div>

                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50">
                        <TableHead className="text-xs font-medium text-slate-600">类型</TableHead>
                        <TableHead className="text-xs font-medium text-slate-600">标识符</TableHead>
                        <TableHead className="text-xs font-medium text-slate-600">原因</TableHead>
                        <TableHead className="w-12" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {blacklist.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="p-0">
                            <Empty className="py-8">
                              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-100">
                                <AlertTriangle className="w-5 h-5 text-slate-400" />
                              </div>
                              <EmptyTitle className="text-sm text-slate-500">暂无黑名单条目</EmptyTitle>
                              <EmptyDescription className="text-xs text-slate-400">
                                点击上方"添加条目"按钮添加自定义黑名单
                              </EmptyDescription>
                            </Empty>
                          </TableCell>
                        </TableRow>
                      ) : (
                        blacklist.map(item => (
                          <TableRow key={item.id} className="hover:bg-slate-50/50">
                            <TableCell>
                              <Badge variant="outline" className="text-xs">{TYPE_LABELS[item.type]}</Badge>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-slate-700">{item.identifier}</TableCell>
                            <TableCell className="text-xs text-slate-600">{item.reason}</TableCell>
                            <TableCell>
                              <button onClick={() => removeBlacklistItem(item.id)} className="text-slate-400 hover:text-red-600 transition-colors">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* 添加表单 */}
                {showAddBlacklist && (
                  <div className="mt-3 p-5 rounded-xl border-2 border-blue-200 bg-blue-50/50 space-y-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-1">
                      <Plus className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-medium text-blue-800">新增黑名单条目</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-xs text-slate-600 mb-1.5 block">标识类型</Label>
                        <Select
                          value={newBlacklistType}
                          onValueChange={v => setNewBlacklistType(v as BlacklistItem['type'])}
                        >
                          <SelectTrigger className="w-full h-9 bg-white">
                            <SelectValue placeholder="选择标识类型" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="wallet">钱包地址</SelectItem>
                            <SelectItem value="passport">护照号</SelectItem>
                            <SelectItem value="name">姓名</SelectItem>
                            <SelectItem value="email">邮箱</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs text-slate-600 mb-1.5 block">标识符</Label>
                        <Input
                          value={newBlacklistId}
                          onChange={e => setNewBlacklistId(e.target.value)}
                          placeholder="如：0x... 或 护照号"
                          className="h-9 text-sm bg-white"
                        />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs text-slate-600 mb-1.5 block">添加原因</Label>
                      <Textarea
                        value={newBlacklistReason}
                        onChange={e => setNewBlacklistReason(e.target.value)}
                        placeholder="请说明添加该条目的原因..."
                        className="text-sm min-h-[60px] bg-white"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <Button size="sm" variant="ghost" onClick={() => setShowAddBlacklist(false)}>取消</Button>
                      <Button size="sm" onClick={addBlacklistItem} className="bg-blue-600 hover:bg-blue-700">确认添加</Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* ============ 模块D：可插拔模块 ============ */}
          <Card className="border-slate-200/80 shadow-sm overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-violet-500 to-violet-400" />
            <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-violet-50/40 to-transparent pb-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4 text-violet-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-sm font-semibold">模块 D · 可插拔合规模块</CardTitle>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-slate-500">可选 P2</Badge>
                  </div>
                  <CardDescription className="text-[11px] mt-0.5">
                    可扩展合规规则市场 · 根据司法管辖区启用额外合规模块
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-2 gap-3">
                {PLUGGABLE_MODULES.map(m => {
                  const Icon = m.icon;
                  const enabled = enabledModules.includes(m.id);
                  const available = m.status === 'available';
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "relative p-4 rounded-lg border-2 transition-all",
                        enabled
                          ? 'border-violet-400 bg-violet-50/60 shadow-sm'
                          : available
                            ? 'border-slate-200 bg-white hover:border-slate-300'
                            : 'border-slate-200 bg-slate-50/50 opacity-60'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div className={cn(
                          "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
                          enabled ? 'bg-violet-200 text-violet-700' : 'bg-slate-100 text-slate-500'
                        )}>
                          <Icon className="w-4.5 h-4.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <div className="font-semibold text-sm text-slate-800">{m.name}</div>
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">{m.tag}</Badge>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed mb-3 line-clamp-2">{m.desc}</p>
                          {available ? (
                            <Button
                              size="sm"
                              variant={enabled ? 'default' : 'outline'}
                              className="h-7 text-xs"
                              onClick={() => toggleModule(m.id)}
                            >
                              {enabled ? <><CheckCircle2 className="w-3 h-3 mr-1" /> 已启用</> : '启用模块'}
                            </Button>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-slate-500">即将推出</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {enabledModules.length > 0 && (
                <div className="mt-4 p-3 rounded-lg bg-violet-50/60 border border-violet-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-600" />
                  <span className="text-xs text-violet-700">
                    已启用 <span className="font-semibold">{enabledModules.length}</span> 个扩展模块
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 底部操作栏 */}
          <div className="flex items-center justify-between pt-4 pb-2 border-t border-slate-100 mt-2">
            <Button variant="outline" size="sm" className="gap-1.5 h-9 text-xs">
              <ArrowLeft className="w-3.5 h-3.5" />
              上一步 · 经济参数
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" className="h-9 text-xs text-slate-500">保存草稿</Button>
              <Button size="sm" className="h-9 text-xs bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-200">
                下一步 · 材料上传
                <ArrowLeft className="w-3.5 h-3.5 ml-1 rotate-180" />
              </Button>
            </div>
          </div>
        </div>

        {/* 右侧：配置摘要 */}
        <div className="space-y-4">
          <div className="sticky top-24 space-y-4">
            <Card className="border-slate-200/80 shadow-sm overflow-hidden">
              <div className="h-1 bg-gradient-to-r from-[#0fdac6] to-[#0a9e8e]" />
              <div className="px-5 pt-4 pb-3 border-b border-slate-100">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0fdac6]" />
                  合规配置摘要
                </h3>
              </div>
              <div className="p-5 space-y-4 text-xs bg-white">
                {/* 完成度指示器 */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[rgb(238,253,246)] border border-[rgb(32,221,164)]/30">
                  <div className="relative w-10 h-10 flex items-center justify-center">
                    <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e2e8f0" strokeWidth="3" />
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="#0fdac6" strokeWidth="3"
                        strokeDasharray={`${(4/4)*97} 97`}
                        strokeLinecap="round" />
                    </svg>
                    <span className="absolute text-xs font-bold text-[#0a9e8e]">4/4</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-800">全部完成</p>
                    <p className="text-[11px] text-slate-500">4 个模块均已配置</p>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1.5">投资者准入</div>
                  <div className="space-y-1 text-slate-700 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">KYC:</span>
                      <span className="font-semibold">{kycLevel}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">国籍:</span>
                      <span className="font-semibold">{nationalityMode === 'whitelist' ? '白名单' : '黑名单'} {nationalityList.length} 国</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">类型:</span>
                      <span className="font-semibold">{investorTypes.length > 0 ? investorTypes.map(t => INVESTOR_TYPES.find(x => x.value === t)?.label).join('、') : '未选择'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">风险:</span>
                      <span className="font-semibold">{RISK_LEVELS.find(r => r.value === riskLevel)?.label}+ 及以上</span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1.5">持仓限制</div>
                  <div className="space-y-1 text-slate-700 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">申购:</span>
                      <span className="font-mono font-semibold">${Number(minSubscription).toLocaleString()} - ${Number(maxSubscription).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">持仓上限:</span>
                      <span className="font-mono font-semibold">${Number(maxHolding).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">人数上限:</span>
                      <span className="font-mono font-semibold">{maxInvestors} 人</span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1.5">黑名单筛查</div>
                  <div className="flex flex-wrap gap-1">
                    {amlEnabled && <Badge variant="outline" className="text-[10px] py-0 h-4 bg-[rgb(238,253,246)] text-[#0a9e8e] border-[rgb(32,221,164)]/40">AML</Badge>}
                    {ofacEnabled && <Badge variant="outline" className="text-[10px] py-0 h-4 bg-[rgb(238,253,246)] text-[#0a9e8e] border-[rgb(32,221,164)]/40">OFAC</Badge>}
                    <Badge variant="outline" className="text-[10px] py-0 h-4">{blacklist.length} 条自定义</Badge>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-medium mb-1.5">扩展模块</div>
                  <div className="flex flex-wrap gap-1">
                    {enabledModules.length === 0 ? (
                      <span className="text-slate-400 text-xs">未启用</span>
                    ) : enabledModules.map(id => (
                      <Badge key={id} className="text-[10px] py-0 h-4 bg-violet-50 text-violet-700 hover:bg-violet-50 border-violet-200">
                        {PLUGGABLE_MODULES.find(m => m.id === id)?.name}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 text-[11px] text-[rgb(16,120,90)] bg-[rgb(238,253,246)] p-3 rounded-lg border border-[rgb(32,221,164)]/30">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0fdac6]" />
                  <div>
                    <p className="font-medium mb-0.5">配置生效提醒</p>
                    <p className="text-[11px] leading-relaxed text-[rgb(16,120,90)]/70">合规配置将在投资者申购时实时校验。修改配置不影响已有投资者。</p>
                  </div>
                </div>
              </div>
            </Card>

            {/* 模拟器 */}
            {showSimulator && (
              <Card className="border-[rgb(32,221,164)]/30 shadow-md bg-[rgb(238,253,246)]">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#0fdac6]" />
                    申购模拟器
                  </CardTitle>
                  <CardDescription className="text-[11px]">
                    模拟一个投资者，预览合规检查结果
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-xs space-y-3">
                  <div className="p-3 rounded-md bg-white border border-slate-200">
                    <div className="font-medium text-slate-800 mb-1.5">模拟投资者 #1</div>
                    <div className="space-y-1 text-slate-600">
                      <div>KYC: L1 · 国籍: 美国 · 类型: 专业投资者 · 风险: R4</div>
                      <div>申购金额: $50,000</div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      {kycLevel === 'L1' ? <CheckCircle2 className="w-3.5 h-3.5 text-[#0fdac6]" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                      <span className={kycLevel === 'L1' ? 'text-slate-700' : 'text-red-600'}>
                        KYC 等级 {kycLevel === 'L1' ? '满足' : `不足（要求 ${kycLevel}）`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {(nationalityMode === 'whitelist' ? nationalityList.includes('美国') : !nationalityList.includes('美国'))
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-[#0fdac6]" />
                        : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                      <span className={
                        (nationalityMode === 'whitelist' ? nationalityList.includes('美国') : !nationalityList.includes('美国'))
                          ? 'text-slate-700' : 'text-red-600'
                      }>
                        国籍：美国
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {investorTypes.includes('professional') ? <CheckCircle2 className="w-3.5 h-3.5 text-[#0fdac6]" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                      <span className={investorTypes.includes('professional') ? 'text-slate-700' : 'text-red-600'}>
                        投资者类型：专业投资者
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {4 >= riskLevel ? <CheckCircle2 className="w-3.5 h-3.5 text-[#0fdac6]" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                      <span className={4 >= riskLevel ? 'text-slate-700' : 'text-red-600'}>
                        风险等级：R4 {4 >= riskLevel ? '满足' : '不足'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {50000 >= Number(minSubscription) && (maxSubscription === '' || 50000 <= Number(maxSubscription)) ? <CheckCircle2 className="w-3.5 h-3.5 text-[#0fdac6]" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />}
                      <span className={50000 >= Number(minSubscription) ? 'text-slate-700' : 'text-red-600'}>
                        申购金额：$50,000
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
