# 2026-09-02 质押流程迭代：稳定币接收钱包地址 + 第三方托管钱包系统放款（V4.2）

## 一、变更概要

质押流程两处迭代：

1. **发起质押第 2 步新增「稳定币接收钱包地址」必填录入**：默认预填铸币交付钱包地址（可修改），校验非空——汇银放款时经第三方托管钱包系统将核定金额 HKDAP 转账至该地址。
2. **SCF「放款」由「汇银钱包签名转账」改为「核验入池凭证 → 第三方托管钱包系统线下转账 → 后台标记已放款」**：放款转账在本系统外的第三方托管钱包系统中由操作员线下完成，本系统只做凭证核验与状态标记（录入托管转账流水号）。

## 二、需求详情

- **数据层**（warehouse-tokenization.ts）：
  - `PledgeRecord` 新增 `stablecoinWalletAddress`（稳定币接收钱包地址）、`custodyReleaseRefNo`（托管转账流水号）、`releasedBy`（放款操作岗）；移除 `hkdapReleaseTxHash`/`releaseSignerWallet`（钱包签名放款字段）。
  - `submitPledge` 增加第三参 `opts.stablecoinWalletAddress`（必填）。
  - `releasePledgeHkdap` 参数由 `{ signerWallet, txHash }` 改为 `{ custodyRefNo }`——语义改为「标记已放款」，状态仍 transferred → accruing。
  - 演示种子：mkPledge 统一补 `stablecoinWalletAddress`（与铸币交付钱包一致）与 `custodyReleaseRefNo`（CUST-xxx-HYSC 格式）+ `releasedBy`。
- **发行方质押池页**：质押弹窗第 2 步在品类表下方新增钱包地址输入区（Label + 预填 + 说明「放款时经第三方托管钱包系统转账至该地址」）；弹窗描述同步；提交校验非空；驳回重提预填原地址；入池待放款横幅改为「核验后经第三方托管钱包系统放款至你登记的接收钱包（地址）」；质押状态链「待放款（汇银核验后托管转账）」；链上记录放款行改为「第三方托管钱包系统（汇银线下操作）→ 你的稳定币接收钱包（地址）· 金额 · 托管流水号」。
- **SCF 质押信息页**：放款弹窗整体重做——标题「HKDAP 放款 · 核验凭证并标记已放款」；展示入池凭证（含「核验通过 ✓」徽章）+ 审批核定 + 收款地址（用户登记的稳定币接收钱包）+ 蓝色托管放款说明块 + 托管转账流水号必填输入（校验非空）；移除签名钱包下拉与 Select 导入；确认按钮「核验无误 · 标记已放款 {金额}」；已放款记录展开区展示接收钱包/托管流水号/操作岗。
- **消息中心**（弹窗版 + 全页版）：放款到账、审批转币、待放款提醒三类消息同步第三方托管口径。

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/lib/warehouse-tokenization.ts` | PledgeRecord 三增两删字段、submitPledge/releasePledgeHkdap 签名与语义、种子数据 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 质押第 2 步钱包地址录入（state/校验/预填/重提回填）、横幅与状态链与链上记录放款口径 |
| `src/app/scf/pledges/page.tsx` | 放款弹窗重做（核验凭证 + 托管流水号 + 标记已放款）、记录行凭证展示 |
| `src/components/common/notification-center.tsx` | 3 条消息托管口径 |
| `src/components/common/notification-center-page.tsx` | 同上 |
| `src/lib/prd-docs.ts` | 旅程 A/B 泳道图 4 节点（发起质押补钱包地址、放款改托管标记） |
| `public/prd/warehouse-tokenization-prd.md` | V4.2 版本记录 + 5.3.2 字段表与全链第 3 步 + 5.6.4 放款操作 + 7.1.1 状态流转表 + 7.2 业务规则 + 演示种子表与路径 |

## 四、测试要点

1. **质押第 2 步**：钱包地址默认预填铸币钱包；清空提交被拦截（toast「请录入稳定币（HKDAP）接收钱包地址」）；填写后提交落库 `stablecoinWalletAddress`。✅ 已验证。
2. **主链路**：提交质押（带接收地址）→ SCF 审批（核定金额+合同）→ 发行方签名转币入池 → SCF 放款弹窗（凭证「核验通过 ✓」+ 接收钱包正确显示用户录入地址 + 无签名钱包下拉）→ 空流水号被拦截 → 填流水号标记已放款 → 状态 accruing、托管流水号/操作岗落库。✅ 已全链路验证。
3. 发行方链上记录放款行展示「第三方托管钱包系统 → 稳定币接收钱包 + 托管流水号」。✅ 已验证。
4. 驳回重提：预填原接收钱包地址。
5. 种子数据：已放款记录带 CUST-xxx-HYSC 流水号，展开区正常展示。

## 五、PRD 同步说明

- `public/prd/warehouse-tokenization-prd.md`：V4.2 版本记录；5.3.2 发起质押字段表新增「稳定币接收钱包地址」行、全链第 3 步放款口径重写；5.6.4 SCF 放款操作重写；7.1.1 状态流转表放款行更新；7.2 业务规则段放款描述更新；演示种子表 whr_021 行与演示路径第 9 步更新。
- `src/lib/prd-docs.ts`（嵌入式 PRD）：旅程 A 泳道图「发起质押」节点补钱包地址录入、「核验入池凭证 · 标记已放款」节点更新；旅程 B 对应节点更新；质押链状态机「已入池·待放款」节点描述更新。
