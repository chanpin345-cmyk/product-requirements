'use client';

import { ShieldCheck, UserRound } from 'lucide-react';
import {
  getWarehouseIssuerProfile,
  ISSUER_SHAREHOLDER_GROUP_LABELS,
} from '@/lib/warehouse-issuer-profile';
import { getLatestCreditApplication, CREDIT_REGION_LABELS } from '@/lib/warehouse-credit-application';

/**
 * 客户信息及资料清单（KYB 存档）共享展示面板（V9.75）
 * 渲染 KYB 双主体存档：香港/内地公司基本信息 + 股东和主要管理层明细表。
 * 用于 SCF 授信初审/复核弹窗等审核侧；profile 为 null 或缺 _v=2 时不渲染。
 */
export function IssuerKybInfoPanel() {
  const p = getWarehouseIssuerProfile();
  if (!p || p._v !== 2 || !p.hkCompany || !p.mainlandCompany) return null;
  const rows = (p.managementRows ?? []).filter((r) => r.name.trim() && r.idNumber.trim());
  const entities = [
    { label: '香港公司', e: p.hkCompany },
    { label: '内地公司', e: p.mainlandCompany },
  ] as const;
  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden text-sm">
      <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-600 flex items-center gap-1.5">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        客户信息及资料清单（KYB 存档）
      </div>
      <div className="p-3 space-y-3">
        {/* V9.75 修订三：授信负责人（随最近一次授信申请归档） */}
        {(() => {
          const creditLatest = getLatestCreditApplication();
          if (!creditLatest?.contactPerson) return null;
          return (
            <div className="rounded-md border border-gray-100 bg-gray-50/60 px-2.5 py-2 text-xs space-y-0.5">
              <div className="flex justify-between gap-3">
                <span className="text-gray-500 shrink-0 flex items-center gap-1"><UserRound className="h-3.5 w-3.5 text-blue-600" />授信负责人（最近一次申请）</span>
                <span className="text-gray-800 font-medium text-right">{creditLatest.contactPerson}（{creditLatest.contactTitle || '—'} · {creditLatest.contactPhone || '—'}）</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-gray-500">申请轮次 / 时间</span>
                <span className="text-gray-800">第 {creditLatest.round} 轮 · {creditLatest.submittedAt ? new Date(creditLatest.submittedAt).toLocaleString('zh-CN') : '—'}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-gray-500">公司所属地区</span>
                <span className="text-gray-800">{creditLatest.companyRegion ? CREDIT_REGION_LABELS[creditLatest.companyRegion] : '未标注'}</span>
              </div>
            </div>
          );
        })()}
        {/* 双公司基本信息（两栏紧凑） */}
        <div className="grid gap-3 sm:grid-cols-2">
          {entities.map(({ label, e }) => (
            <div key={label} className="rounded-md border border-gray-100 bg-gray-50/60 p-2.5 text-xs space-y-1">
              <div className="font-semibold text-gray-700">{label}</div>
              <div className="flex justify-between gap-2"><span className="text-gray-500 shrink-0">公司名称</span><span className="text-gray-800 text-right min-w-0 truncate">{e.companyName || '—'}</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-500 shrink-0">注册资本</span><span className="text-gray-800 text-right">{e.registeredCapital || '—'}</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-500 shrink-0">注册地址</span><span className="text-gray-800 text-right min-w-0 truncate">{e.registeredAddress || '—'}</span></div>
              <div className="flex justify-between gap-2"><span className="text-gray-500 shrink-0">成立时间</span><span className="text-gray-800 text-right">{e.foundedAt || '—'}</span></div>
            </div>
          ))}
        </div>
        {/* 股东和主要管理层明细 */}
        <div className="rounded-md border border-gray-100 overflow-hidden">
          <div className="px-2.5 py-1.5 bg-gray-50 text-[11px] font-medium text-gray-500">公司股东和主要管理层（{rows.length} 人）</div>
          {rows.length === 0 ? (
            <div className="px-2.5 py-2 text-xs text-gray-400">未填写管理层信息</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-left text-[10px] text-gray-400">
                    <th className="py-1.5 px-2 font-medium">分组</th>
                    <th className="py-1.5 px-2 font-medium">姓名/名称</th>
                    <th className="py-1.5 px-2 font-medium">身份证号/统一社会信用代码</th>
                    <th className="py-1.5 px-2 font-medium">持股比例%</th>
                    <th className="py-1.5 px-2 font-medium">联系电话/邮箱</th>
                    <th className="py-1.5 px-2 font-medium">住址</th>
                    <th className="py-1.5 px-2 font-medium">实控人</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-gray-50 last:border-0">
                      <td className="py-1.5 px-2"><span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100 whitespace-nowrap">{ISSUER_SHAREHOLDER_GROUP_LABELS[r.group]}</span></td>
                      <td className="py-1.5 px-2 text-gray-800 whitespace-nowrap">{r.name}</td>
                      <td className="py-1.5 px-2 text-gray-500 font-mono">{r.idNumber}</td>
                      <td className="py-1.5 px-2 text-gray-500">{r.shareholdingPercent || '—'}</td>
                      <td className="py-1.5 px-2 text-gray-500">{r.contact || '—'}</td>
                      <td className="py-1.5 px-2 text-gray-500 max-w-[160px] truncate">{r.address || '—'}</td>
                      <td className="py-1.5 px-2">{r.isController ? <span className="text-emerald-600 font-medium">✓</span> : <span className="text-gray-300">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
