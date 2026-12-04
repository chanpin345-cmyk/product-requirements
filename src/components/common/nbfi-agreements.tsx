'use client';

import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

/**
 * V9.152：非银金融机构端双协议（依据《非银金融机构端用户注册与服务协议.pdf》与《平台钱包使用协议_非银金融机构端.pdf》
 * ——星辰大海數科控股 BVI 2190522 · 香港合规版 V1.0 · 2026-12-02）
 * 非银金融机构在后台注册时须勾选同意两份文件后才能完成注册：
 * ① 《非银金融机构端用户注册与服务协议》（13 页 · 七条 + 两附件）；② 《平台钱包使用协议》非银金融机构端（20 页 · 十条 + 三附件）。
 * 灰底条勾选（严禁默认勾选）+ 协议名内嵌「查看预览」弹窗；不勾齐两份不能注册。
 */

export const NBFI_REG_AGREEMENT_TITLE = '《非银金融机构端用户注册与服务协议》';
export const NBFI_WALLET_AGREEMENT_TITLE = '《平台钱包使用协议》';

/** 非银金融机构端用户注册与服务协议全文摘编（香港合规版 V1.0 · 七条 + 两附件） */
function NbfiRegAgreementBody() {
  return (
    <div className="space-y-3 text-xs text-gray-600 leading-relaxed">
      <div className="rounded border border-gray-200 bg-gray-50 p-3 space-y-1">
        <p className="font-medium text-gray-800 text-sm">星辰大海數科控股有限公司 · 非银金融机构端用户注册与服务协议（香港合规版 V1.0）</p>
        <p>STARRYSEA DIGITAL TECHNOLOGY HOLDING LIMITED · BVI 公司编号 2190522 · 版本日期 2026 年 12 月 2 日</p>
      </div>
      <p>本协议由星辰大海數科控股有限公司（平台运营方）与非银金融机构（NBFI）订立。非银金融机构作为<strong>独立持牌资金方</strong>，应自行负责贷款、担保、仓储、资金收付及处置的合法合规和最终商业决定；点击「同意」、完成注册或使用非银金融机构端即以数据电文形式接受本协议。</p>

      <p className="font-medium text-gray-800 text-sm">第一条 定义、主体与协议组成</p>
      <p>「平台」指平台运营方运营的网站、应用程序、接口和技术系统；「非银金融机构端」指平台向非银金融机构开放的完整业务流程管理环境。锁仓/解锁文件由商户或外部仓库（保税仓）上传，上传人对其文件负责；非银金融机构端《平台钱包使用协议》为本协议的补充协议，就钱包事项以该协议为准。强制性法律优先。</p>

      <p className="font-medium text-gray-800 text-sm">第二条 账户、牌照与合规职责</p>
      <p>非银金融机构应持有开展香港放债业务所需的<strong>有效放债人牌照</strong>或依法属豁免主体/豁免贷款；及时更新牌照、持牌条件、授权签字人、投诉热线等合规信息；建立并执行客户尽职调查、实益拥有人识别、制裁及负面信息筛查、可疑交易监测报告、反恐怖融资和反欺诈制度；订立贷款协议前向商户解释利率、利息总额、还款安排、违约后果、担保物占有出售及提前到期权并依法留记录；平台页面涉及贷款业务的应事先审核合法性并确保准确展示牌照号码、投诉热线与法定风险警示；合法公平非骚扰催收并建立投诉处理机制；按岗位设置管理员、经办、复核、放款、解质押和处置权限（最小权限、双人复核、定期权限审查）；依法保存记录并接受监管查询检查。</p>

      <p className="font-medium text-gray-800 text-sm">第三条 非银金融机构业务流程与独立职责</p>
      <p>以审慎贷款人标准独立审查商户资信、还款能力、贸易背景、融资用途与交易文件，独立决定授信及全部贷款条件；独立核验仓单和货物（签发主体、真实性、唯一性、货物存在、数量、质量、地点、保险、权属及处置可行性）；合理调查空单、重复仓单、一单多押、一货多卖、权利负担等风险；确认外部锁仓完成后方可在平台记录状态（平台记录不代替外部法律手续）；自行完成质押、控制、登记、通知或其他担保完善安排；通过银行账户、约定银行渠道或自托管钱包完成放款并依据实际划款、链上交易哈希与到账凭证确认（平台不执行、不清算、不托管资金）；商户满足结清/替换/部分释放等条件后明确授权解锁仓；不得通过平台或智能合约自动处分担保资产或执行担保权；不得依赖平台状态作为其授信、担保、放款、解锁或处置合法性的充分依据。</p>

      <p className="font-medium text-gray-800 text-sm">第四条 数据、记录与保密</p>
      <p>各方遵守香港《个人资料（私隐）条例》（第 486 章）按合法、必要、最小范围处理个人资料；个人资料转移须有合法依据并采取安全措施；平台系统记录可作业务处理证据之一但可由相反证据推翻；对非公开商业信息承担保密义务（依法披露或已公开的除外）。</p>

      <p className="font-medium text-gray-800 text-sm">第五条 平台服务边界与责任限制</p>
      <p>平台仅提供账户、文件、流程、通知、日志、导出和接口等技术工具；所有授信、质押、放款、解质押、解锁和处置决定均由非银金融机构独立作出并承担后果；平台不持有、不保管、不划转资金，不持有货物、仓单或担保权益，不担任贷款人、质押权人、仓储保管人、货物监管人或处置代理人；就同一事件或同一损失的全部累计责任以<strong>港币 10,000 元为上限</strong>（欺诈、故意不当行为或依法不得限制的责任除外）。</p>

      <p className="font-medium text-gray-800 text-sm">第六条 变更、暂停、终止与通知</p>
      <p>重大协议变更提前通知（紧急安全或合规变更可即时实施）；安全风险、欺诈、违法使用、认证失效或严重违约时平台可在必要范围和期限内暂停或终止服务；非银金融机构可申请停止使用或注销账户（终止不影响已产生权利义务与依法记录留存）；电子通知成功进入指定系统视为送达。</p>

      <p className="font-medium text-gray-800 text-sm">第七条 适用法律与争议解决</p>
      <p>本协议及非合同义务适用香港特别行政区法律；争议提交香港国际仲裁中心（HKIAC）按其机构仲裁规则最终解决——<strong>仲裁地香港、仲裁员一名、仲裁语言中文</strong>（英文证据可无需翻译提交，仲裁庭另有指令除外）；中英文不一致以中文文本为准；非银金融机构的注册、授权代表、操作员及电子接受记录构成确定当事人与签署时间的依据，无需另行纸质签署。</p>

      <p className="font-medium text-gray-800 text-sm">共同附件</p>
      <p>附件一：锁仓与解锁仓文件的最低信息要求；附件二：角色权限与独立交易文件清单。</p>

      <p className="text-[11px] text-gray-400">以上为演示原型摘编版（中英文双语原文以平台发布的签署文档为准）；正式协议以平台发布的签署版为准。页面勾选即视为电子签字；严禁默认勾选。</p>
    </div>
  );
}

/** 平台钱包使用协议（非银金融机构端）全文摘编（香港合规版 V1.0 · 十条 + 三附件） */
function NbfiWalletAgreementBody() {
  return (
    <div className="space-y-3 text-xs text-gray-600 leading-relaxed">
      <div className="rounded border border-gray-200 bg-gray-50 p-3 space-y-1">
        <p className="font-medium text-gray-800 text-sm">星辰大海數科控股有限公司 · 平台钱包使用协议 · 非银金融机构端（香港合规版 V1.0）</p>
        <p>STARRYSEA DIGITAL TECHNOLOGY HOLDING LIMITED · BVI 公司编号 2190522 · 版本日期 2026 年 12 月 2 日</p>
      </div>
      <p>本协议由平台运营方与完成平台注册并开立或绑定钱包的非银金融机构（用户）订立，为《用户注册与服务协议（非银金融机构端）》的补充协议；就钱包事项本协议优先，就贷款、质押、放款决策、解质押及处置事项以注册协议及交易文件为准。点击「同意」、完成钱包绑定或首次发起钱包交易，即不可撤销地同意附件一所列费率、计费公式、扣费方式及扣费标准。</p>

      <p className="font-medium text-gray-800 text-sm">第一条 定义与协议组成</p>
      <p>「钱包」指用户通过平台界面接入或绑定的、由用户自行持有的 MPC 自托管数字钱包；「放款」指非银金融机构依据交易文件向商户钱包地址划付资金的行为（不含服务费及 Gas 费）；「年度基础服务费」指第 5.4 条所述费用。</p>

      <p className="font-medium text-gray-800 text-sm">第二条 钱包开立、自托管与账户安全</p>
      <p>钱包由用户自行开立/选择并绑定至平台；**用户是钱包资产的唯一持有人与控制人**。钱包采用 MPC（安全多方计算）动态 2-of-2 签名机制；用户应妥善保管本地密钥分片、恢复凭据与账户认证工具（平台运营方不是用户的托管人、受托人、代理人、投资顾问或资产管理者，不代用户签署交易，不持有、不控制、不处分钱包资产）；应建立放款、复核与对账岗位权限（最小权限、双人复核）。</p>

      <p className="font-medium text-gray-800 text-sm">第三条 钱包功能与使用规则</p>
      <p>钱包功能限于资产查看、收款、放款、账单查询与扣费授权管理；不得用于欺诈、洗钱、恐怖融资、逃避制裁或任何非法用途；地址填写错误、链类型选择错误、金额错误等操作风险由用户自行承担。</p>

      <p className="font-medium text-gray-800 text-sm">第四条 放款、还款与业务处理</p>
      <p>钱包支持对外发起放款及与质押借款业务相关的资金处理；业务处理以相关交易文件与平台流程记录为准。</p>

      <p className="font-medium text-gray-800 text-sm">第五条 费用与计费</p>
      <p><strong>放款服务费</strong>：非银金融机构就其每笔实际放款按放款金额的 <strong>0.3%</strong> 支付——放款划款时与 Gas 费同笔从钱包额外扣除，不从放款金额中扣减（商户实收金额等于放款金额）；该费用不以贷款申请、审批或取得贷款为条件，不得转嫁给商户或从放款本金中扣减；余额不足支付放款金额、服务费及 Gas 费的，平台有权不构建或广播该笔放款。<strong>出金服务费不适用于非银金融机构端</strong>。<strong>年度基础服务费</strong>：每个后台账户每年 USD 100（首个服务年度自钱包开通起算）；服务年度内发生合格业务事件（质押登记成功、放款到账、还款入账、解质押完成、处置完成）的免收；费用以美元计价结算；每次扣费后提供电子对账单或收据；平台调整费用提前三十（30）天通知。</p>

      <p className="font-medium text-gray-800 text-sm">第六条 用户职责与合规</p>
      <p>用户应确保资金来源合法、遵守反洗钱与制裁合规要求，并配合平台的合理核查。</p>

      <p className="font-medium text-gray-800 text-sm">第七条 扣费授权与抵销</p>
      <p>用户授权平台按本协议约定从钱包资产中扣收服务费与链上 gas 费；在适用法律允许范围内平台可行使抵销权。</p>

      <p className="font-medium text-gray-800 text-sm">第八条 平台服务边界与责任限制</p>
      <p>平台不持有香港放债人牌照、虚拟资产服务提供者牌照、储值支付工具牌照或银行牌照，不从事放债、汇款、货币兑换、数字资产交易、托管或吸收存款等受规管活动；仅提供钱包界面、交易构建、广播、记账、对账、计费、通知及技术支持，不作出授信、放款、解质押、解锁或处置决定，对钱包资产无托管义务；就同一事件或同一损失的全部累计责任以<strong>港币 10,000 元为上限</strong>（欺诈、故意不当行为或依法不得限制的责任除外）；不对间接、附带、特殊、惩罚性或后果性损失承担责任。</p>

      <p className="font-medium text-gray-800 text-sm">第九条 暂停、终止与销户</p>
      <p>出现安全风险、欺诈、违法使用、认证失效、监管要求或严重违约时，平台可在必要范围和期限内暂停或限制相关功能；用户可申请注销钱包账户（欠费不因注销而免除）；终止后用户仍可直接通过其自托管钱包控制钱包资产（平台从未持有该等资产）。</p>

      <p className="font-medium text-gray-800 text-sm">第十条 数据、通知、法律与争议</p>
      <p>各方遵守香港《个人资料（私隐）条例》（第 486 章）；电子通知成功进入指定系统视为送达；本协议及非合同义务适用香港特别行政区法律；争议提交香港国际仲裁中心（HKIAC）按其机构仲裁规则最终解决（仲裁地香港、仲裁员一名、仲裁语言中文）。</p>

      <p className="font-medium text-gray-800 text-sm">共同附件</p>
      <p>附件一：费率表、计费公式与示例；附件二：钱包与交易状态定义；附件三：钱包功能权限、扣费授权与欠费处理。</p>

      <p className="text-[11px] text-gray-400">以上为演示原型摘编版（中英文双语原文以平台发布的签署文档为准）；正式协议以平台发布的签署版为准。页面勾选即视为电子签字；严禁默认勾选。</p>
    </div>
  );
}

/** 协议预览弹窗（kind：reg=非银金融机构注册协议 / wallet=平台钱包使用协议非银端） */
export function NbfiAgreementPreviewDialog({ open, onOpenChange, kind }: {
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
            {kind === 'reg' ? NBFI_REG_AGREEMENT_TITLE : NBFI_WALLET_AGREEMENT_TITLE}（非银金融机构端 · 香港合规版 V1.0）
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="rounded border border-gray-200 bg-gray-50 p-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 text-xs">
            <div className="flex justify-between"><span className="text-gray-500">适用场景</span><span className="font-medium">{kind === 'reg' ? '非银金融机构后台注册' : '非银金融机构钱包开通 / 使用'}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">签署效力</span><span className="font-medium">勾选=电子签字 · 法律效力</span></div>
          </div>
          {kind === 'reg' ? <NbfiRegAgreementBody /> : <NbfiWalletAgreementBody />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>关闭预览</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 灰底条单协议勾选块（SCF 注册页用）：仅《非银金融机构端用户注册与服务协议》——钱包协议在钱包激活环节勾选 */
export function NbfiRegisterAgreementCheckbox({ checked, onChecked }: {
  checked: boolean;
  onChecked: (checked: boolean) => void;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onChecked(!checked); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChecked(!checked); } }}
        className="flex items-start gap-2.5 text-sm cursor-pointer rounded-lg bg-gray-50 border border-gray-100 px-4 py-3.5"
      >
        <Checkbox checked={checked} onCheckedChange={(v) => onChecked(v === true)} className="mt-0.5" onClick={(e) => e.stopPropagation()} />
        <span className="flex-1 text-xs text-gray-600 leading-relaxed">
          我已阅读并同意
          <button
            type="button"
            className="text-emerald-800 underline underline-offset-2 hover:text-emerald-700 font-medium"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPreview(true); }}
          >
            {NBFI_REG_AGREEMENT_TITLE}
          </button>
        </span>
      </div>
      {preview && (
        <NbfiAgreementPreviewDialog open onOpenChange={(o) => { if (!o) setPreview(false); }} kind="reg" />
      )}
    </>
  );
}

/**
 * 灰底条双协议勾选块（备用导出）：同时勾选注册协议 + 钱包协议（当前未使用——
 * V9.152 定稿口径为注册页单勾注册协议、钱包激活环节单勾钱包协议）。
 */
export function NbfiAgreementsCheckbox({ regChecked, walletChecked, onChange }: {
  regChecked: boolean;
  walletChecked: boolean;
  /** 任一勾选状态变化回调（reg / wallet 两个新状态） */
  onChange: (next: { reg: boolean; wallet: boolean }) => void;
}) {
  const [preview, setPreview] = useState<'reg' | 'wallet' | null>(null);

  const row = (kind: 'reg' | 'wallet') => {
    const checked = kind === 'reg' ? regChecked : walletChecked;
    const title = kind === 'reg' ? NBFI_REG_AGREEMENT_TITLE : NBFI_WALLET_AGREEMENT_TITLE;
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
            className="text-emerald-800 underline underline-offset-2 hover:text-emerald-700 font-medium"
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
        <NbfiAgreementPreviewDialog open onOpenChange={(o) => { if (!o) setPreview(null); }} kind={preview} />
      )}
    </>
  );
}

/** 灰底条单协议勾选块（非银金融机构钱包激活用）：仅《平台钱包使用协议》——注册协议已在 SCF 注册页签署 */
export function NbfiWalletAgreementCheckbox({ checked, onChecked }: {
  checked: boolean;
  onChecked: (checked: boolean) => void;
}) {
  const [preview, setPreview] = useState(false);
  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onChecked(!checked); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChecked(!checked); } }}
        className="flex items-start gap-2.5 text-sm cursor-pointer rounded-lg bg-gray-50 border border-gray-100 px-4 py-3.5"
      >
        <Checkbox checked={checked} onCheckedChange={(v) => onChecked(v === true)} className="mt-0.5" onClick={(e) => e.stopPropagation()} />
        <span className="flex-1 text-xs text-gray-600 leading-relaxed">
          我已阅读并同意
          <button
            type="button"
            className="text-emerald-800 underline underline-offset-2 hover:text-emerald-700 font-medium"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPreview(true); }}
          >
            {NBFI_WALLET_AGREEMENT_TITLE}（非银金融机构端）
          </button>
        </span>
      </div>
      {preview && (
        <NbfiAgreementPreviewDialog open onOpenChange={(o) => { if (!o) setPreview(false); }} kind="wallet" />
      )}
    </>
  );
}
