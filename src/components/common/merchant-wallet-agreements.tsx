'use client';

import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

/**
 * V9.151：商户端创建钱包双协议（依据《商户端用户注册与服务协议.pdf》与《平台钱包使用协议_商户端.pdf》
 * ——星辰大海數科控股 BVI 2190522 · 香港合规版 V1.0 · 2026-12-02）
 * 商户在商户后台创建钱包时须勾选同意两份文件后才能完成钱包创建：
 * ① 《商户端用户注册与服务协议》（15 页 · 八条）；② 《平台钱包使用协议》商户后台（20 页 · 十条）。
 * 灰底条勾选（严禁默认勾选）+ 协议名内嵌「查看预览」弹窗；不勾齐两份不能创建。
 */

export const MERCHANT_REG_AGREEMENT_TITLE = '《商户端用户注册与服务协议》';
export const MERCHANT_WALLET_AGREEMENT_TITLE = '《平台钱包使用协议》';

/** 商户端用户注册与服务协议全文摘编（香港合规版 V1.0 · 八条） */
function MerchantRegAgreementBody() {
  return (
    <div className="space-y-3 text-xs text-gray-600 leading-relaxed">
      <div className="rounded border border-gray-200 bg-gray-50 p-3 space-y-1">
        <p className="font-medium text-gray-800 text-sm">星辰大海數科控股有限公司 · 商户端用户注册与服务协议（香港合规版 V1.0）</p>
        <p>STARRYSEA DIGITAL TECHNOLOGY HOLDING LIMITED · BVI 公司编号 2190522 · 版本日期 2026 年 12 月 2 日</p>
      </div>
      <p>本协议由星辰大海數科控股有限公司（平台运营方）与使用商户端的企业用户（商户）订立。「商户端」仅向商户开放本协议所述有限功能；商户应确保其注册主体与实际业务主体一致。</p>

      <p className="font-medium text-gray-800 text-sm">第一条 定义、主体与协议组成</p>
      <p>「平台」指平台运营方运营并向商户及非银金融机构开放的网站、应用程序、接口和技术系统。「锁仓文件」指由外部仓库、托管人或经授权的保税仓创建的、证明货物或仓单已被锁仓的文件或数据电文；「解锁文件」指证明锁仓限制已解除的文件或数据电文。本协议包括正文、附件、平台依法公示并明确纳入的操作规则、隐私政策及个人资料收集声明，强制性法律优先。</p>

      <p className="font-medium text-gray-800 text-sm">第二条 注册认证、账户安全与操作员</p>
      <p>商户必须是依法成立并有效存续的企业或其他组织（个人不得注册商户端账户）；应提供真实、准确、完整、清晰且最新的注册信息并及时更新；平台可合理核验并要求补充资料或拒绝、暂停不完整的认证，不保证注册必然获批。应对授权代表与操作员有效管理（权限最低必要、离职/岗位变化及时调整）；解锁文件的上传、替换或撤回应至少由两名获授权人员复核。妥善保管账户密码、验证码、数字证书等认证工具。</p>

      <p className="font-medium text-gray-800 text-sm">第三条 商户的核心职责</p>
      <p>确保通过商户端提交的锁仓/解锁文件真实、准确、完整、合法并与外部记录一致；配合平台运营方、非银金融机构的合理核查；遵守香港法律及适用法域法律，不得将商户端用于欺诈、洗钱、恐怖融资或非法用途。</p>

      <p className="font-medium text-gray-800 text-sm">第四条 锁仓与解锁仓文件</p>
      <p>锁仓/解锁文件须可与具体仓单、货物及融资业务对应；上传即视为确认文件与外部记录一致；在非银金融机构接受或依赖前可按页面规则撤回或替换。</p>

      <p className="font-medium text-gray-800 text-sm">第五条 香港合规、费用与第三方</p>
      <p>各方负责取得并维持自身所需的牌照、注册、批准与合规；非银金融机构负责其香港放贷业务合规、贷款条款与费用合规；仓储、保险、检验、估值或其他第三方费用必须真实、透明并有合法依据。</p>

      <p className="font-medium text-gray-800 text-sm">第六条 平台服务边界与责任限制</p>
      <p>平台仅提供技术工具与流程记录功能，不是借贷、质押或处置交易的当事人；不对货物存在、仓单真实唯一、权属完整作出保证；就同一事件或同一损失的全部累计责任设有上限（欺诈、故意不当行为或依法不得限制的责任除外）。</p>

      <p className="font-medium text-gray-800 text-sm">第七条 数据、记录与保密</p>
      <p>各方遵守香港《个人资料（私隐）条例》（第 486 章）按合法、必要、最小范围处理个人资料；对非公开商业信息承担保密义务（依法披露或已公开的除外）。</p>

      <p className="font-medium text-gray-800 text-sm">第八条 变更、通知、法律与争议</p>
      <p>重大变更提前通知；本协议及因本协议产生的非合同义务适用香港特别行政区法律；争议提交香港国际仲裁中心（HKIAC）按其机构仲裁规则最终解决（仲裁地香港、仲裁语言中文）。</p>

      <p className="text-[11px] text-gray-400">以上为演示原型摘编版（中英文双语原文以平台发布的签署文档为准）；正式协议以平台发布的签署版为准。页面勾选即视为电子签字；严禁默认勾选。</p>
    </div>
  );
}

/** 平台钱包使用协议全文摘编（香港合规版 V1.0 · 十条） */
function MerchantWalletAgreementBody() {
  return (
    <div className="space-y-3 text-xs text-gray-600 leading-relaxed">
      <div className="rounded border border-gray-200 bg-gray-50 p-3 space-y-1">
        <p className="font-medium text-gray-800 text-sm">星辰大海數科控股有限公司 · 平台钱包使用协议 · 商户后台（香港合规版 V1.0）</p>
        <p>STARRYSEA DIGITAL TECHNOLOGY HOLDING LIMITED · BVI 公司编号 2190522 · 版本日期 2026 年 12 月 2 日</p>
      </div>
      <p>本协议由平台运营方与在商户后台开立、接入或绑定平台钱包的用户（用户）订立，涵盖平台钱包的开立、使用、费用、安全与相关服务。</p>

      <p className="font-medium text-gray-800 text-sm">第一条 定义与协议组成</p>
      <p>「钱包」指用户通过平台界面接入或绑定的、由用户自行持有的 MPC 自托管数字钱包；「钱包地址」指钱包在区块链上的唯一标识。本协议包括正文、附件、平台依法公示并明确纳入的操作规则与费用政策，强制性法律优先。</p>

      <p className="font-medium text-gray-800 text-sm">第二条 钱包开立、自托管与账户安全</p>
      <p>钱包由用户自行开立/选择并绑定至平台；**用户是钱包资产的唯一持有人与控制人**。钱包采用 MPC（安全多方计算）动态 2-of-2 签名机制；用户应妥善保管本地密钥分片、恢复凭据与账户认证工具（平台运营方不是用户的托管人、受托人、代理人、投资顾问或资产管理者，不代用户签署交易，不持有、不控制、不处分钱包资产）。应提供真实、准确、完整的企业核验信息并完成钱包开立流程。</p>

      <p className="font-medium text-gray-800 text-sm">第三条 钱包功能与使用规则</p>
      <p>钱包功能限于资产查看、收款、对外转账、账单查询与扣费授权管理；不得用于欺诈、洗钱、恐怖融资、逃避制裁或任何非法用途；地址填写错误、链类型选择错误、金额错误、向不支持地址或合约转账、私钥泄露等操作风险由用户自行承担。</p>

      <p className="font-medium text-gray-800 text-sm">第四条 放款、还款与业务处理</p>
      <p>钱包支持接收放款、对外发起还款及与质押借款业务相关的资金处理；业务处理以相关交易文件与平台流程记录为准。</p>

      <p className="font-medium text-gray-800 text-sm">第五条 费用与计费</p>
      <p>放款服务费不适用于商户后台；**对外转账服务费**按每笔实际转出的钱包资产金额计收（不含 gas 费），**同一钱包累计服务费以转账总额的 0.2% 为上限**；费用以美元计价并结算；每次扣费后平台提供电子对账单或收据；平台可因成本、合规或业务原因调整费用，调整前三十（30）天通知。</p>

      <p className="font-medium text-gray-800 text-sm">第六条 用户职责与合规</p>
      <p>用户应确保资金来源合法、遵守反洗钱与制裁合规要求，并配合平台的合理核查。</p>

      <p className="font-medium text-gray-800 text-sm">第七条 扣费授权与抵销</p>
      <p>用户授权平台按本协议约定从钱包资产中扣收服务费与链上 gas 费；在适用法律允许范围内平台可行使抵销权。</p>

      <p className="font-medium text-gray-800 text-sm">第八条 平台服务边界与责任限制</p>
      <p>平台提供技术工具与流程记录，不是用户资产的托管人或交易当事人；就同一事件或同一损失的全部累计责任以**港币 10,000 元为上限**（欺诈、故意不当行为或依法不得限制的责任除外）；不对间接、附带、特殊、惩罚性或后果性损失承担责任。</p>

      <p className="font-medium text-gray-800 text-sm">第九条 暂停、终止与销户</p>
      <p>出现安全风险、欺诈、违法使用、认证失效或严重违约时，平台可在必要范围和期限内暂停或终止服务；用户可申请销户，终止不影响已产生权利义务与依法记录留存。</p>

      <p className="font-medium text-gray-800 text-sm">第十条 数据、通知、法律与争议</p>
      <p>各方遵守香港《个人资料（私隐）条例》（第 486 章）；电子通知成功进入指定系统视为送达；本协议及非合同义务适用香港特别行政区法律；争议提交香港国际仲裁中心（HKIAC）按其机构仲裁规则最终解决（仲裁地香港、仲裁员一名、仲裁语言中文）。</p>

      <p className="text-[11px] text-gray-400">以上为演示原型摘编版（中英文双语原文以平台发布的签署文档为准）；正式协议以平台发布的签署版为准。页面勾选即视为电子签字；严禁默认勾选。</p>
    </div>
  );
}

/** 协议预览弹窗（kind：reg=商户端注册协议 / wallet=平台钱包使用协议） */
export function MerchantWalletAgreementPreviewDialog({ open, onOpenChange, kind }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: 'reg' | 'wallet';
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-gray-700" />
            {kind === 'reg' ? MERCHANT_REG_AGREEMENT_TITLE : MERCHANT_WALLET_AGREEMENT_TITLE}（香港合规版 V1.0）
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded border border-gray-200 bg-gray-50 p-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 text-xs">
            <div className="flex justify-between"><span className="text-gray-500">适用场景</span><span className="font-medium">{kind === 'reg' ? '商户后台账户注册' : '商户创建 / 使用平台钱包'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">签署效力</span><span className="font-medium">勾选=电子签字 · 法律效力</span></div>
          </div>
          {kind === 'reg' ? <MerchantRegAgreementBody /> : <MerchantWalletAgreementBody />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭预览</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * 灰底条双协议勾选块（创建钱包用）：须同时勾选两份文件（严禁默认勾选），
 * 每份协议名内嵌「查看预览」弹窗。onBothChecked 在两份同时勾选时回调 true。
 */
export function MerchantWalletAgreementsCheckbox({ regChecked, walletChecked, onChange }: {
  regChecked: boolean;
  walletChecked: boolean;
  /** 任一勾选状态变化回调（reg / wallet 两个新状态） */
  onChange: (next: { reg: boolean; wallet: boolean }) => void;
}) {
  const [preview, setPreview] = useState<'reg' | 'wallet' | null>(null);

  const row = (kind: 'reg' | 'wallet') => {
    const checked = kind === 'reg' ? regChecked : walletChecked;
    const title = kind === 'reg' ? MERCHANT_REG_AGREEMENT_TITLE : MERCHANT_WALLET_AGREEMENT_TITLE;
    return (
      <div
        key={kind}
        role="button"
        tabIndex={0}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onChange({ reg: kind === 'reg' ? !checked : regChecked, wallet: kind === 'wallet' ? !checked : walletChecked }); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChange({ reg: kind === 'reg' ? !checked : regChecked, wallet: kind === 'wallet' ? !checked : walletChecked }); } }}
        className="flex items-start gap-2.5 text-sm cursor-pointer"
      >
        <Checkbox checked={checked} onCheckedChange={(v) => onChange({ reg: kind === 'reg' ? v === true : regChecked, wallet: kind === 'wallet' ? v === true : walletChecked })} className="mt-0.5" onClick={(e) => e.stopPropagation()} />
        <span className="flex-1 text-xs text-gray-600 leading-relaxed">
          我已阅读并同意
          <button
            type="button"
            className="text-gray-800 underline underline-offset-2 hover:text-emerald-700 font-medium"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPreview(kind); }}
          >
            {title}
          </button>
        </span>
      </div>
    );
  };

  return (
    <>
      <div className="rounded-lg bg-gray-50 border border-gray-100 px-4 py-3.5 space-y-2.5">
        {row('reg')}
        {row('wallet')}
      </div>
      {preview !== null && (
        <MerchantWalletAgreementPreviewDialog open onOpenChange={(o) => { if (!o) setPreview(null); }} kind={preview} />
      )}
    </>
  );
}
