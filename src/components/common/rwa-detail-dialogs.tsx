'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { DocumentCenterItem } from '@/lib/rwa-ops-data';
import {
  printSubscriptionAgreement,
  type SubscriptionAgreementRecord,
} from '@/lib/subscription-agreements';
import { Download, ExternalLink, FileText } from 'lucide-react';

const documentStatusClass: Record<string, string> = {
  已通过: 'bg-emerald-100 text-emerald-700',
  待审核: 'bg-amber-100 text-amber-700',
  需补正: 'bg-red-100 text-red-700',
  已归档: 'bg-blue-100 text-blue-700',
  approved: 'bg-emerald-100 text-emerald-700',
  pending: 'bg-amber-100 text-amber-700',
  rejected: 'bg-red-100 text-red-700',
  completed: 'bg-blue-100 text-blue-700',
  expired: 'bg-slate-100 text-slate-700',
};

const evidenceStatusLabel: Record<string, string> = {
  approved: '已通过',
  pending: '待审核',
  rejected: '已驳回',
  completed: '已完成',
  expired: '已过期',
};

export type AgreementDetailMode = 'preAgreement' | 'shareAgreement' | 'combined';

export interface EvidenceFileLike {
  id: string;
  name: string;
  category: string;
  owner: string;
  uploadedAt: string;
  status: string;
  note?: string;
  sourcePlatform?: string;
  relatedAsset?: string;
}

function statusLabel(status: string) {
  return evidenceStatusLabel[status] || status;
}

function statusClass(status: string) {
  return documentStatusClass[status] || 'bg-slate-100 text-slate-700';
}

function downloadDemo(title: string) {
  alert(`下载：${title}`);
}

function renderOnlinePreview(fileName: string, note?: string) {
  const lowerName = fileName.toLowerCase();
  const isPdf = lowerName.endsWith('.pdf');
  const isImage = /\.(png|jpe?g|webp|gif|svg)$/.test(lowerName);
  return (
    <section className="rounded-lg border bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-gray-900">在线预览</p>
        <Badge variant="outline">{isPdf ? 'PDF' : isImage ? '图片' : '文件'}</Badge>
      </div>
      <div className="rounded-lg border border-dashed bg-slate-50 p-4">
        {isImage ? (
          <div className="flex h-56 items-center justify-center rounded-md bg-white text-sm text-gray-500">图片预览：{fileName}</div>
        ) : isPdf ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-md bg-white text-center text-sm text-gray-500">
            <FileText className="mb-3 h-10 w-10 text-red-500" />
            <p className="font-medium text-gray-900">{fileName}</p>
            <p className="mt-1">PDF 在线预览区域</p>
          </div>
        ) : (
          <div className="flex h-40 flex-col items-center justify-center rounded-md bg-white text-center text-sm text-gray-500">
            <FileText className="mb-3 h-8 w-8 text-indigo-500" />
            <p className="font-medium text-gray-900">{fileName}</p>
            <p className="mt-1">该类型文件支持在线查看摘要与下载原件。</p>
          </div>
        )}
      </div>
      {note && <p className="mt-3 text-xs leading-5 text-gray-500">{note}</p>}
    </section>
  );
}

function CrossPortalPrototypeLinks({ assetLabel }: { assetLabel?: string }) {
  const links = [
    { label: '发行方资料复核', href: '/issuer/assets/1' },
    { label: '中介资料中心', href: '/intermediary/files?role=accounting-firm' },
    { label: '管理后台资产中心', href: '/admin/assets?tab=initial-review' },
    { label: '投资者披露页', href: '/investor/assets/1' },
  ];

  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900">跨门户核对入口</p>
          <p className="mt-1 text-xs leading-5 text-gray-500">
            当前资料关联 {assetLabel || '同一 RWA 资产'}，评审时可跳到不同门户核对状态、文件与披露口径。
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {links.map((link) => (
          <Link key={link.href} href={link.href}>
            <Button variant="outline" size="sm" className="gap-1 bg-white">
              {link.label}
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ReviewChecklist({ ownerLabel }: { ownerLabel?: string }) {
  const checks = [
    '文件归属方、项目和任务绑定清晰',
    '最新版本、历史版本、提交时间可追溯',
    '审核结论、驳回原因和补正入口可回流到来源门户',
    '投资者端只披露已通过版本，后台保留完整审核留痕',
  ];

  return (
    <section className="rounded-lg border border-amber-200 bg-amber-50/70 p-4">
      <p className="font-semibold text-amber-950">真实审核关注点</p>
      <p className="mt-1 text-xs leading-5 text-amber-800">
        当前资料由 {ownerLabel || '资料提供方'} 提交，审核时需确认文件版本、来源、状态和补正链路一致。
      </p>
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        {checks.map((item) => (
          <div key={item} className="rounded-md bg-white px-3 py-2 text-xs text-amber-900">
            {item}
          </div>
        ))}
      </div>
    </section>
  );
}

export function AgreementDetailDialog({
  open,
  onOpenChange,
  record,
  mode = 'combined',
  description = '页内查看协议详情，不跳转到其他平台页面。',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: SubscriptionAgreementRecord | null;
  mode?: AgreementDetailMode;
  description?: string;
}) {
  const title = mode === 'preAgreement' ? '认购协议书详情' : mode === 'shareAgreement' ? '份额确认书详情' : '认购记录与协议详情';
  const primaryId = mode === 'preAgreement' ? record?.preAgreementId : record?.shareAgreementId;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {record && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border bg-slate-50 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" />
                <p className="font-semibold text-gray-900">{mode === 'combined' ? record.subscriptionId : primaryId}</p>
                <Badge className="bg-emerald-100 text-emerald-700">已归档</Badge>
              </div>
              <p className="mt-2 text-gray-600">
                {record.investorName} 针对 {record.assetName} 的认购记录，包含认购协议书、链上支付凭证和份额确认书。
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 md:grid-cols-4">
              <div>
                <p className="text-gray-500">投资者</p>
                <p className="font-semibold">{record.investorName}</p>
              </div>
              <div>
                <p className="text-gray-500">投资者类型</p>
                <p className="font-semibold">{record.investorType}</p>
              </div>
              <div>
                <p className="text-gray-500">RWA资产</p>
                <p className="font-semibold">{record.assetName}</p>
              </div>
              <div>
                <p className="text-gray-500">资产代码</p>
                <p className="font-semibold">{record.assetCode}</p>
              </div>
              <div>
                <p className="text-gray-500">认购金额</p>
                <p className="font-semibold">${record.amount.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-gray-500">NAV</p>
                <p className="font-semibold">{record.nav}</p>
              </div>
              <div>
                <p className="text-gray-500">认购份额</p>
                <p className="font-semibold">{record.shares.toFixed(4)} {record.assetCode}</p>
              </div>
              <div>
                <p className="text-gray-500">支付方式</p>
                <p className="font-semibold">{record.paymentMethod === 'extension' ? '插件钱包' : '手机App钱包'}</p>
              </div>
              <div>
                <p className="text-gray-500">签署时间</p>
                <p className="font-semibold">{record.signedAt}</p>
              </div>
              <div>
                <p className="text-gray-500">完成时间</p>
                <p className="font-semibold">{record.completedAt}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-gray-500">持牌机构</p>
                <p className="font-semibold">{record.licensedInstitution}</p>
              </div>
              <div className="col-span-2 md:col-span-4">
                <p className="text-gray-500">钱包地址</p>
                <p className="break-all font-mono text-xs">{record.walletAddress}</p>
              </div>
              <div className="col-span-2 md:col-span-4">
                <p className="text-gray-500">交易哈希</p>
                <p className="break-all font-mono text-xs">{record.txHash}</p>
              </div>
            </div>

            {(mode === 'combined' || mode === 'preAgreement') && (
              <section className="rounded-lg border bg-white p-4 leading-relaxed text-gray-700">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-gray-900">认购协议正文</p>
                  <Badge variant="outline">{record.preAgreementId}</Badge>
                </div>
                <p>{record.agreementBody}</p>
              </section>
            )}

            {(mode === 'combined' || mode === 'shareAgreement') && (
              <section className="rounded-lg border bg-white p-4 leading-relaxed text-gray-700">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-gray-900">份额确认书正文</p>
                  <Badge variant="outline">{record.shareAgreementId}</Badge>
                </div>
                <p>
                  平台已根据认购支付成功结果确认 {record.shares.toFixed(4)} {record.assetCode} 份额，
                  该份额确认书与认购协议书、钱包签名、链上交易哈希共同构成本笔认购的完整归档材料。
                </p>
              </section>
            )}

            <section className="rounded-lg border bg-white p-4">
              <p className="mb-2 font-semibold text-gray-900">投资者签署信息</p>
              {record.investorSignatureDataUrl ? (
                <img
                  src={record.investorSignatureDataUrl}
                  alt="投资者签名"
                  className="h-28 w-full rounded border bg-slate-50 object-contain"
                />
              ) : (
                <div className="flex h-28 w-full items-center justify-center rounded border bg-slate-50 text-xs text-gray-400">
                  暂无签名图
                </div>
              )}
              <p className="mt-2 text-xs text-gray-500">签署人：{record.investorSignatoryName || record.investorName}</p>
            </section>

            <div className="flex justify-end">
              <Button variant="outline" className="gap-2" onClick={() => printSubscriptionAgreement(record)}>
                <Download className="h-4 w-4" />
                导出 PDF
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function EvidenceFileDetailDialog({
  open,
  onOpenChange,
  file,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: EvidenceFileLike | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{file?.name || '文件详情'}</DialogTitle>
          <DialogDescription>查看文件的归属、状态、内容摘要和跨平台来源。</DialogDescription>
        </DialogHeader>
        {file && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-lg bg-slate-50 p-4 md:grid-cols-2">
              <div>
                <p className="text-gray-500">文件分类</p>
                <p className="font-semibold">{file.category}</p>
              </div>
              <div>
                <p className="text-gray-500">审核状态</p>
                <Badge className={statusClass(file.status)}>{statusLabel(file.status)}</Badge>
              </div>
              <div>
                <p className="text-gray-500">提交方</p>
                <p className="font-semibold">{file.owner}</p>
              </div>
              <div>
                <p className="text-gray-500">上传时间</p>
                <p className="font-semibold">{file.uploadedAt}</p>
              </div>
              <div>
                <p className="text-gray-500">来源平台</p>
                <p className="font-semibold">{file.sourcePlatform || '跨平台合规归档'}</p>
              </div>
              <div>
                <p className="text-gray-500">关联 RWA 资产</p>
                <p className="font-semibold">{file.relatedAsset || '-'}</p>
              </div>
            </div>
            <div className="rounded-lg border bg-white p-4 leading-relaxed text-gray-700">
              <p className="mb-2 font-semibold text-gray-900">文件内容预览</p>
              <p>
                {file.note ||
                  `${file.name} 已归档在 ${file.category} 下，用于平台审核、发行方运营查看和管理后台合规追溯。当前展示文件摘要、状态和来源链路。`}
              </p>
            </div>
            {renderOnlinePreview(file.name, file.note)}
            <div className="flex justify-end">
              <Button variant="outline" className="gap-2" onClick={() => downloadDemo(file.name)}>
                <Download className="h-4 w-4" />
                下载
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DocumentItemDetailDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: DocumentCenterItem | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{item?.title || '文件详情'}</DialogTitle>
          <DialogDescription>查看该资料在投资者、发行方、持牌机构与管理后台之间的归档内容。</DialogDescription>
        </DialogHeader>
        {item && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4">
              <div>
                <p className="text-gray-500">分类</p>
                <p className="font-semibold">{item.category}</p>
              </div>
              <div>
                <p className="text-gray-500">状态</p>
                <Badge className={statusClass(item.status)}>{item.status}</Badge>
              </div>
              <div>
                <p className="text-gray-500">所属用户/机构</p>
                <p className="font-semibold">{item.owner}</p>
              </div>
              <div>
                <p className="text-gray-500">RWA资产</p>
                <p className="font-semibold">{item.asset}</p>
              </div>
              <div>
                <p className="text-gray-500">更新时间</p>
                <p className="font-semibold">{item.updatedAt}</p>
              </div>
              {typeof item.amount === 'number' && (
                <div>
                  <p className="text-gray-500">认购金额</p>
                  <p className="font-semibold">${item.amount.toLocaleString()}</p>
                </div>
              )}
              {typeof item.shares === 'number' && (
                <div>
                  <p className="text-gray-500">认购份额</p>
                  <p className="font-semibold">{item.shares.toLocaleString()}</p>
                </div>
              )}
              {item.txHash && (
                <div className="col-span-2">
                  <p className="text-gray-500">交易哈希</p>
                  <p className="break-all font-mono text-xs">{item.txHash}</p>
                </div>
              )}
            </div>
            <div className="rounded-lg border bg-white p-4 text-gray-700">
              {item.description || '该文件用于跨平台合规追溯。'}
            </div>
            {renderOnlinePreview(item.title, item.description)}
            {item.fileList && item.fileList.length > 0 && (
              <section className="rounded-lg border bg-white p-4">
                <p className="mb-3 font-semibold text-gray-900">包含文件内容</p>
                <div className="space-y-3">
                  {item.fileList.map((file) => (
                    <div key={`${item.id}-${file.name}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-gray-900">{file.name}</p>
                        <Badge className={statusClass(file.status)}>{file.status}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">{file.type} · 上传时间 {file.uploadedAt}</p>
                      {file.note && <p className="mt-2 text-gray-700">{file.note}</p>}
                      <div className="mt-3">{renderOnlinePreview(file.name, file.note)}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}
            <div className="flex justify-end">
              <Button variant="outline" className="gap-2" onClick={() => downloadDemo(item.title)}>
                <Download className="h-4 w-4" />
                下载
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
