'use client';

import { useState } from 'react';
import { FileText, ShieldCheck } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/**
 * 平台付费协议勾选组件（V9.112）
 *
 * 铁律：勾选=签字（法律效力）；严禁默认勾选——未勾选不能继续下一步。
 * 协议内容含收费标准/封顶/明细：商户转账服务费千二（融资款优先、封顶=融资总额×0.2%、超出只收真实 gas）、
 * 汇银放款服务费千三（合计千五）、账户管理费 100 USDC/年（有融资免收）。
 */
export function PlatformFeeAgreementCheckbox({ party, checked, onSigned, label }: {
  party: 'merchant' | 'huiyin';
  /** 受控勾选态（父组件持有，严禁默认 true） */
  checked: boolean;
  /** 勾选变化回调（调用方在此落 signFeeAgreement / 清除） */
  onSigned: (checked: boolean) => void;
  /** 勾选行文案（默认按 party 生成） */
  label?: string;
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const defaultLabel = party === 'merchant'
    ? '我已阅读并同意签署《平台付费服务协议》（勾选即视为电子签字，具有法律效力）'
    : '我已阅读并同意《平台付费服务协议》（汇银侧签署一次、永久有效；勾选即视为电子签字）';
  return (
    <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-3 space-y-2">
      <div className="text-sm font-medium text-gray-800 flex items-center gap-1.5">
        <ShieldCheck className="h-4 w-4 text-violet-600" />
        平台付费服务协议 <span className="text-red-500">*</span>
        <span className="text-[11px] font-normal text-gray-400">收费标准/封顶/明细以协议为准</span>
      </div>
      <label className="flex items-start gap-2 text-sm cursor-pointer rounded border border-violet-100 bg-white px-3 py-2">
        <Checkbox
          checked={checked}
          onCheckedChange={(v) => onSigned(v === true)}
          className="mt-0.5"
        />
        <span className="flex-1">
          <button type="button" className="text-violet-700 hover:underline font-medium inline-flex items-center gap-1" onClick={(e) => { e.preventDefault(); setPreviewOpen(true); }}>
            <FileText className="h-3.5 w-3.5" /> 平台付费服务协议（预览）
          </button>
          <span className="block text-xs text-gray-500 mt-0.5">{label ?? defaultLabel}</span>
        </span>
      </label>
      <FeeAgreementPreviewDialog open={previewOpen} onOpenChange={setPreviewOpen} party={party} />
    </div>
  );
}

/** 付费协议全文预览弹窗（收费标准/封顶/明细写入协议） */
export function FeeAgreementPreviewDialog({ open, onOpenChange, party }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  party: 'merchant' | 'huiyin';
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-violet-600" />
            平台付费服务协议（演示版 v1.0）
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded border border-gray-200 bg-gray-50 p-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 text-xs">
            <div className="flex justify-between"><span className="text-gray-500">协议方</span><span className="font-medium">{party === 'merchant' ? '商户（融资用户 / 小 B）' : '汇银金融机构（大 B）'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">生效方式</span><span className="font-medium">{party === 'merchant' ? '创建钱包/联合登录时勾选签署' : '注册时签署一次 · 永久有效'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">签署效力</span><span className="font-medium">勾选=电子签字 · 法律效力</span></div>
            <div className="flex justify-between"><span className="text-gray-500">计价单位</span><span className="font-medium">USDC</span></div>
          </div>
          <div className="rounded border border-gray-200 p-3 text-xs text-gray-600 leading-relaxed space-y-2">
            <p className="font-medium text-gray-800">一、收费名目与费率</p>
            <p>1. <b>商户转账服务费（千二）</b>：商户通过平台钱包转出融资款时，平台按转出金额的 0.2%（千二）收取平台服务费；服务费按<b>融资款优先</b>原则计收——累计计收服务费封顶为累计融资放款总额 × 0.2%，超出融资额度的转账部分平台不再收取服务费、仅收取真实链上 gas 费。</p>
            <p>2. <b>汇银放款服务费（千三）</b>：平台按每笔放款总额的 0.3%（千三）向汇银收取放款服务费；该费用由汇银额外支付，不占用放款本金（商户实收 = 核定放款金额）。商户千二 + 汇银千三 = 合计千五。</p>
            <p>3. <b>账户管理费（100 USDC/年）</b>：纯钱包用户（年度内无融资记录）按 100 USDC/年收取账户管理费，于年度周期届满后该用户首次转账时扣收；年度内有融资放款记录的账户免收当年账户管理费（类信用卡免年费机制）。</p>
            <p className="font-medium text-gray-800">二、两笔名目（严禁混同）</p>
            <p>钱包转账时展示与扣收的费用分为两笔独立名目：<b>① 真实链上 gas 费</b>（矿工费，链上可查）与 <b>② 平台服务费</b>（本协议项下平台收费）。平台服务费不得以 gas 费名义计收或展示——链上交易记录可查证，混同展示存在法律风险。</p>
            <p className="font-medium text-gray-800">三、最大可转金额</p>
            <p>发起转账时平台将实时计算并提示最大可转金额（余额扣除 gas 费、平台服务费及到期账户管理费后的可用转出额度）；超出最大可转金额的转账将被拒绝执行。</p>
            <p className="font-medium text-gray-800">四、其他</p>
            <p>本协议为演示原型模拟文档；正式协议以平台发布的签署版为准。费率调整时平台将提前公告并推送重阅提示。</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭预览</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
