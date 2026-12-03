'use client';

import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

/**
 * V9.150：保税仓端用户注册与服务协议（依据《保税仓端用户注册与服务协议.pdf》香港合规版 V1.0 · 2026-12-02）
 * 星辰大海數科控股有限公司（BVI 2190522）与经邀请注册的保税仓订立；邀请注册制、仅办理锁仓/解锁仓凭证上传。
 * 注册页灰底条协议文字内嵌「查看预览」链接；勾选=电子签字，严禁默认勾选；不勾选不能完成注册。
 */

export const BONDED_WAREHOUSE_AGREEMENT_TITLE = '《保税仓端用户注册与服务协议》';

/** 协议全文预览（按 PDF 七条 + 两附件结构归纳；演示版摘编——正式版以平台发布的签署文档为准） */
function BondedWarehouseAgreementBody() {
  return (
    <div className="space-y-3 text-xs text-gray-600 leading-relaxed">
      <div className="rounded border border-gray-200 bg-gray-50 p-3 space-y-1">
        <p className="font-medium text-gray-800 text-sm">星辰大海數科控股有限公司 · 保税仓端用户注册与服务协议（香港合规版 V1.0）</p>
        <p>STARRYSEA DIGITAL TECHNOLOGY HOLDING LIMITED · BVI 公司编号 2190522 · 版本日期 2026 年 12 月 2 日</p>
      </div>
      <p>本协议由星辰大海數科控股有限公司（平台运营方）与经邀请完成保税仓端注册的外部仓库（含保税仓库，保税仓）订立。保税仓端采用<strong>邀请注册制</strong>：保税仓应事先向平台运营方提供并经书面确认其指定联系邮箱，凭邀请链接注册。点击「同意」、完成注册或使用保税仓端即以数据电文形式接受本协议。</p>

      <p className="font-medium text-gray-800 text-sm">第一条 定义、主体与协议组成</p>
      <p>「保税仓端」仅向经邀请的保税仓开放，用于上传锁仓凭证与解锁仓凭证及必要辅助功能；保税仓通过保税仓端仅办理锁仓凭证与解锁仓凭证的上传以及必要的账户、状态查看和通知功能，**不是商户与非银金融机构之间借款、质押、仓储或处置交易的当事人**，不就融资业务作出任何决定或承诺；应自行承担其上传凭证的真实性、准确性、完整性及外部锁仓、解锁仓实际完成情况的责任。本协议自首次电子接受、勾选接受、完成注册或实际使用之日（较早者）生效。「访问密钥」（App Key/App Secret/数字证书等）由双方各自配置、分别保管并负责定期更换。</p>

      <p className="font-medium text-gray-800 text-sm">第二条 邀请注册、账户安全与操作员</p>
      <p>邀请注册制——未经平台邀请不得注册账户；邀请链接仅供该保税仓使用。应提交真实、准确、完整、清晰且最新的注册资料（主体信息、仓库经营资质或备案、注册地址、授权代表、受益所有人、操作员及指定联系邮箱）并及时更新。平台可合理核验并要求补充资料或拒绝、暂停不完整认证，不保证注册必然获批。应管理授权代表与操作员（权限最低必要、离职/岗位变化及时调整）；**解锁仓凭证的上传、替换或撤回应至少由两名获授权人员复核（其中至少一人为管理员或复核人）**。妥善保管账户密码、验证码、数字证书等认证工具，发现泄露立即修改并通知平台。</p>

      <p className="font-medium text-gray-800 text-sm">第三条 保税仓的核心职责</p>
      <p>及时、准确地上传锁仓/解锁仓凭证，确保凭证与外部记录一致；遵守香港法律及仓库所在地法律，不得用于欺诈、洗钱、恐怖融资、逃避制裁等；上传锁仓凭证前确认外部锁仓已实际完成；上传解锁仓凭证前必须已取得非银金融机构的明确有效授权；妥善保存全部原始记录、系统日志及通信记录不少于相关融资业务全部结清后七（7）年；配合平台运营方、商户及非银金融机构的合理核查与调查。因违反本协议或上传虚假、未经授权或不完整材料产生的损失、第三方索赔、监管后果及合理维权费用由保税仓承担。</p>

      <p className="font-medium text-gray-800 text-sm">第四条 锁仓凭证与解锁仓凭证</p>
      <p>凭证应至少包含附件一所列信息并与原锁仓凭证、具体仓单、货物及融资业务对应；上传即视为确认外部锁仓已实际完成且凭证与外部记录一致；部分解锁仓的凭证应清楚说明解锁范围、剩余锁仓范围及相关变更；非银金融机构接受或依赖前可按页面规则撤回或替换。</p>

      <p className="font-medium text-gray-800 text-sm">第五条 平台服务边界与责任限制</p>
      <p>平台仅提供技术、信息展示、流程记录、通知、日志和凭证管理工具，不提供锁仓/解锁仓审批、仓储监管、货物验收、质押设立确认或融资服务；平台不是仓储、融资、质押或处置关系的当事人；不持有、不保管、不接触货物，不持有客户资金；就同一事件或同一损失的全部累计责任以**港币 10,000 元为上限**（欺诈、故意不当行为或依法不得限制的责任除外）；平台不就保税仓端账户开通、注册、凭证上传收取任何费用；保税仓不签署、不使用《平台钱包使用协议》。</p>

      <p className="font-medium text-gray-800 text-sm">第六条 数据、记录与保密</p>
      <p>平台仅为提供、维护、保护服务及履行法定义务处理保税仓提交的资料；各方遵守香港《个人资料（私隐）条例》（第 486 章）按合法、必要、最小范围处理个人资料。</p>

      <p className="font-medium text-gray-800 text-sm">第七条 变更、终止、通知与争议</p>
      <p>重大协议变更提前通知（紧急安全或合规变更可即时实施）；安全风险、欺诈、违法使用等情形平台可暂停或终止服务；终止不影响已产生权利义务与依法记录留存；**争议提交香港国际仲裁中心（HKIAC）按其机构仲裁规则最终解决——仲裁地香港、仲裁员一名、仲裁语言中文**；本协议适用香港特别行政区法律；保税仓的注册与电子接受记录构成确定当事人与签署时间的依据，无需另行纸质签署。</p>

      <p className="font-medium text-gray-800 text-sm">共同附件</p>
      <p>附件一：锁仓与解锁仓文件的最低信息要求；附件二：角色权限与独立交易文件清单（商户/非银金融机构/保税仓及外部系统各自权限与文件清单）。</p>

      <p className="text-[11px] text-gray-400">以上为演示原型摘编版（中英文双语原文以平台发布的签署文档为准）；正式协议以平台发布的签署版为准。页面勾选即视为电子签字，与手写签署具有同等法律效力；严禁默认勾选。</p>
    </div>
  );
}

/** 协议预览弹窗 */
export function BondedWarehouseAgreementPreviewDialog({ open, onOpenChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-gray-700" />
            {BONDED_WAREHOUSE_AGREEMENT_TITLE}（香港合规版 V1.0）
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded border border-gray-200 bg-gray-50 p-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 text-xs">
            <div className="flex justify-between"><span className="text-gray-500">适用场景</span><span className="font-medium">保税仓仓库后台账号注册（邀请制）</span></div>
            <div className="flex justify-between"><span className="text-gray-500">签署效力</span><span className="font-medium">勾选=电子签字 · 法律效力</span></div>
          </div>
          <BondedWarehouseAgreementBody />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭预览</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 灰底条协议勾选块（WMS 注册页用）：勾选框 + 协议名内嵌预览链接 */
export function BondedWarehouseAgreementCheckbox({ checked, onChecked }: {
  checked: boolean;
  onChecked: (checked: boolean) => void;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <>
      <label className="flex items-start gap-2.5 text-sm cursor-pointer rounded-lg bg-gray-50 border border-gray-100 px-4 py-3.5">
        <Checkbox checked={checked} onCheckedChange={(v) => onChecked(v === true)} className="mt-0.5" />
        <span className="flex-1 text-xs text-gray-600 leading-relaxed">
          我已阅读并同意
          <button
            type="button"
            className="text-gray-800 underline underline-offset-2 hover:text-amber-700 font-medium"
            onClick={(e) => { e.preventDefault(); setPreview(true); }}
          >
            {BONDED_WAREHOUSE_AGREEMENT_TITLE}
          </button>
        </span>
      </label>
      {preview && (
        <BondedWarehouseAgreementPreviewDialog open onOpenChange={(o) => { if (!o) setPreview(false); }} />
      )}
    </>
  );
}
