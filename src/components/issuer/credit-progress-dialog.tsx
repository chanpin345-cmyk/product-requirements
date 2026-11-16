'use client';

/**
 * 授信进度弹窗（V9.68 修订）——工作台「查看进度」专用：
 * 只展示授信审批进度相关内容（状态徽章 / 轮次 / 当前阶段说明 / 初审复核留痕 / 驳回意见），
 * 不渲染 KYB 企业信息表单——与「修改资料 / 重新提交」场景（走 KYB 弹窗）职责分离。
 */

import { useEffect, useState } from 'react';
import { CreditCard, Clock, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getLatestCreditApplication, getCreditValidity, useWarehouseCreditSignal,
  CREDIT_STATUS_LABELS, CREDIT_REGION_LABELS,
  type WarehouseCreditApplication,
} from '@/lib/warehouse-credit-application';

export function CreditProgressDialog({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  useWarehouseCreditSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const latest: WarehouseCreditApplication | null = mounted ? getLatestCreditApplication() : null;
  const validity = mounted ? getCreditValidity() : null;
  const expired = Boolean(latest?.status === 'approved' && validity && !validity.withinTerm);

  const statusBadge = latest ? (
    expired
      ? <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-700">授信已过期</span>
      : <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
          latest.status === 'approved' ? 'bg-emerald-100 text-emerald-700'
          : latest.status === 'rejected' ? 'bg-red-100 text-red-700'
          : 'bg-blue-100 text-blue-700'
        }`}>{CREDIT_STATUS_LABELS[latest.status]}</span>
  ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className={`h-5 w-5 ${expired ? 'text-red-600' : 'text-blue-600'}`} />
            授信申请进度
          </DialogTitle>
        </DialogHeader>

        {!latest ? (
          <div className="py-6 text-center text-sm text-gray-500">尚无授信申请记录——请先在「企业信息」弹窗提交授信申请</div>
        ) : (
          <div className="space-y-3">
            {/* 当前状态 */}
            <div className={`rounded-lg border p-3 space-y-1.5 ${expired ? 'border-red-200 bg-red-50/60' : latest.status === 'approved' ? 'border-emerald-200 bg-emerald-50/60' : latest.status === 'rejected' ? 'border-red-200 bg-red-50/60' : 'border-blue-200 bg-blue-50/60'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium">
                  {latest.status === 'pending_first' && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
                  {latest.status === 'pending_second' && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
                  {latest.status === 'approved' && !expired && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                  {expired && <XCircle className="h-4 w-4 text-red-600" />}
                  {latest.status === 'rejected' && <XCircle className="h-4 w-4 text-red-600" />}
                  <span className={expired ? 'text-red-800' : 'text-gray-800'}>{expired ? '授信已过期' : CREDIT_STATUS_LABELS[latest.status]}</span>
                  {statusBadge}
                </div>
                <span className="text-xs text-gray-400">第 {latest.round} 轮</span>
              </div>
              {/* 阶段说明 */}
              {latest.status === 'pending_first' && <p className="text-xs text-blue-700">授信申请已提交，等待金融机构业务专员初审（核定授信额度 / 利率 / 期限）——请耐心等待审批。</p>}
              {latest.status === 'pending_second' && <p className="text-xs text-blue-700">初审已通过，等待业务主管复核确认（强制换人）——复核生效后授信即可使用。</p>}
              {latest.status === 'approved' && !expired && (
                <div className="text-xs text-emerald-800 space-y-0.5">
                  <p>授信已生效。</p>
                  <div className="flex justify-between"><span className="text-gray-500">生效授信额度</span><span className="font-semibold">{latest.finalLimit?.toLocaleString('zh-CN')} USD 等值</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">授信利率 / 期限</span><span className="font-semibold">{latest.finalAnnualRate ? `${latest.finalAnnualRate}% 年化` : '—'} · {latest.finalTermDays ? `${latest.finalTermDays} 天` : '长期'}</span></div>
                  {validity?.expiresAt && <div className="flex justify-between"><span className="text-gray-500">有效期</span><span className="font-semibold">至 {validity.expiresAt.toLocaleDateString('zh-CN')}（剩 {validity.remainingDays} 天）</span></div>}
                </div>
              )}
              {expired && (
                <div className="text-xs text-red-700 space-y-0.5">
                  <p>原授信额度 {latest.finalLimit?.toLocaleString('zh-CN') ?? '—'} USD 等值 · 有效期至 {validity?.expiresAt?.toLocaleDateString('zh-CN') ?? '—'}。</p>
                  <p>授信过期后不能发起新的质押借款（可申请创建 / 解质押 / 使用钱包 / 销毁数字凭证）——请重新提交授信申请。</p>
                </div>
              )}
              {latest.status === 'rejected' && (
                <div className="text-xs text-red-700 space-y-0.5">
                  <p>驳回阶段：{latest.rejectedStage === 'second' ? '复核' : '初审'} · 驳回人 {latest.rejectedBy}</p>
                  <p>驳回意见：{latest.rejectReason}</p>
                  <p className="text-red-600">请按驳回意见修改资料后重新提交授信申请。</p>
                </div>
              )}
            </div>

            {/* 申请信息 */}
            <div className="rounded-lg border border-gray-200 px-3 py-2 text-xs space-y-1">
              <div className="flex justify-between"><span className="text-gray-500">公司所属地区</span><span className="text-gray-800">{latest.companyRegion ? CREDIT_REGION_LABELS[latest.companyRegion] : '未标注'}</span></div>
              {latest.contactPerson && <div className="flex justify-between"><span className="text-gray-500">授信负责人</span><span className="text-gray-800">{latest.contactPerson}（{latest.contactTitle || '—'}）</span></div>}
              <div className="flex justify-between"><span className="text-gray-500">提交时间</span><span className="text-gray-800">{new Date(latest.submittedAt).toLocaleString('zh-CN')}</span></div>
            </div>

            {/* 审批留痕 */}
            {(latest.firstReviewedBy || latest.secondReviewedBy) && (
              <div className="rounded-lg border border-gray-200 px-3 py-2 text-xs space-y-1">
                {latest.firstReviewedBy && (
                  <div className="flex justify-between"><span className="text-gray-500">初审</span><span className="text-gray-800">{latest.firstReviewedBy} · {latest.firstReviewedAt ? new Date(latest.firstReviewedAt).toLocaleString('zh-CN') : ''}{latest.creditLimit ? ` · 核定 ${latest.creditLimit.toLocaleString('zh-CN')} USD 等值` : ''}</span></div>
                )}
                {latest.secondReviewedBy && (
                  <div className="flex justify-between"><span className="text-gray-500">复核</span><span className="text-gray-800">{latest.secondReviewedBy} · {latest.secondReviewedAt ? new Date(latest.secondReviewedAt).toLocaleString('zh-CN') : ''}</span></div>
                )}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
