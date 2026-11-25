'use client';

import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

/**
 * V9.114 需求七：机构后台注册协议预览弹窗——用户服务协议 / 钱包平台服务协议。
 * 注册页灰底条协议文字内嵌「查看预览」链接；只读预览（勾选=签字效力仍在注册页勾选框上）。
 */

/** 协议标题 key：user=用户服务协议；wallet=钱包平台服务协议 */
export type OrgAgreementKind = 'user' | 'wallet';

const AGREEMENT_TITLES: Record<OrgAgreementKind, string> = {
  user: 'Starrysea 用户服务协议',
  wallet: '钱包平台服务协议',
};

/** 协议正文（演示版静态文本——正式版以平台发布的签署文档为准） */
function AgreementBody({ kind }: { kind: OrgAgreementKind }) {
  if (kind === 'user') {
    return (
      <div className="rounded border border-gray-200 p-3 text-xs text-gray-600 leading-relaxed space-y-2">
        <p className="font-medium text-gray-800">一、服务内容</p>
        <p>Starrysea 为合作机构（金融机构供应链金融 / 无锡仓仓库后台）提供账户注册、岗位权限、业务后台协同与数据看板等服务；各岗位仅能访问与本职权限相符的功能与数据。</p>
        <p className="font-medium text-gray-800">二、账号与安全</p>
        <p>注册账号仅限本人在授权岗位上使用；须妥善保管账号密码与双因素凭据（邮箱验证码 / 身份验证器动态码）。账号在使用中发生的一切操作视为本账号持有人本人的行为。</p>
        <p className="font-medium text-gray-800">三、电子签署</p>
        <p>本人在页面勾选协议即视为电子签字，与手写签署具有同等法律效力；严禁默认勾选。</p>
        <p className="font-medium text-gray-800">四、其他</p>
        <p>本协议为演示原型模拟文档；正式协议以平台发布的签署版为准。</p>
      </div>
    );
  }
  return (
    <div className="rounded border border-violet-200 p-3 text-xs text-gray-600 leading-relaxed space-y-2">
      <p className="font-medium text-gray-800">一、钱包服务</p>
      <p>Starrysea MPC 托管钱包为用户提供稳定币资产托管、转账、收款与对账服务；钱包资产仅支持平台白名单内代币（USDC / HKDAP / USDT）。</p>
      <p className="font-medium text-gray-800">二、费用名目（两笔独立名目，严禁混同）</p>
      <p>① 真实链上 gas 费（矿工费，链上可查）；② 平台服务费（按《平台付费服务协议》约定费率计收：商户转账服务费千二 / 金融机构放款服务费千三 / 账户管理费 100 USDC/年·有融资免收）。平台服务费不得以 gas 费名义计收或展示。</p>
      <p className="font-medium text-gray-800">三、安全与验证</p>
      <p>敏感操作（转账 / 放款 / 还款）须完成邮箱验证码 + 身份验证器双因素验证；连续错误达上限将触发身份验证器锁定保护。</p>
      <p className="font-medium text-gray-800">四、其他</p>
      <p>本协议为演示原型模拟文档；正式协议以平台发布的签署版为准。</p>
    </div>
  );
}

/** 协议预览弹窗（单协议） */
export function OrgAgreementPreviewDialog({ open, onOpenChange, kind }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: OrgAgreementKind;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-gray-700" />
            {AGREEMENT_TITLES[kind]}（演示版 v1.0）
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded border border-gray-200 bg-gray-50 p-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 text-xs">
            <div className="flex justify-between"><span className="text-gray-500">适用场景</span><span className="font-medium">{kind === 'user' ? '机构后台账号注册' : '钱包激活 / 创建钱包'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">签署效力</span><span className="font-medium">勾选=电子签字 · 法律效力</span></div>
          </div>
          <AgreementBody kind={kind} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭预览</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 灰底条协议勾选块（注册页用）：勾选框 + 协议名内嵌预览链接 */
export function OrgRegisterAgreementCheckbox({ checked, onChecked, kinds }: {
  checked: boolean;
  onChecked: (checked: boolean) => void;
  /** 需展示并可预览的协议清单（SCF：user+wallet；WMS：user） */
  kinds: OrgAgreementKind[];
}) {
  const [preview, setPreview] = useState<OrgAgreementKind | null>(null);
  return (
    <>
      <label className="flex items-start gap-2.5 text-sm cursor-pointer rounded-lg bg-gray-50 border border-gray-100 px-4 py-3.5">
        <Checkbox checked={checked} onCheckedChange={(v) => onChecked(v === true)} className="mt-0.5" />
        <span className="flex-1 text-xs text-gray-600 leading-relaxed">
          我已阅读并同意
          {kinds.map((k, i) => (
            <span key={k}>
              {i > 0 ? '、' : ' '}
              <button
                type="button"
                className="text-gray-800 underline underline-offset-2 hover:text-emerald-700 font-medium"
                onClick={(e) => { e.preventDefault(); setPreview(k); }}
              >
                {AGREEMENT_TITLES[k]}
              </button>
            </span>
          ))}
        </span>
      </label>
      {preview !== null && (
        <OrgAgreementPreviewDialog open onOpenChange={(o) => { if (!o) setPreview(null); }} kind={preview} />
      )}
    </>
  );
}
