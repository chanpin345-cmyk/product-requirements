import type { Subscription } from '@/types';

export interface SubscriptionAgreementRecord {
  id: string;
  subscriptionId: string;
  assetId: string;
  assetName: string;
  assetCode: string;
  investorId: string;
  investorName: string;
  investorType: string;
  walletAddress: string;
  chainId: string;
  amount: number;
  currency: string;
  nav: number;
  shares: number;
  txHash: string;
  signedAt: string;
  completedAt: string;
  preAgreementId: string;
  shareAgreementId: string;
  agreementBody: string;
  investorSignatureDataUrl: string;
  investorSignatoryName: string;
  paymentMethod: 'extension' | 'mobile';
  licensedInstitution: string;
  adminVisible: boolean;
}

const STORAGE_KEY = 'rwa_subscription_agreement_records';

const fallbackRecords: SubscriptionAgreementRecord[] = [
  {
    id: 'agreement_demo_001',
    subscriptionId: 'sub_demo_001',
    assetId: '1c',
    assetName: '投资级公司债券基金',
    assetCode: 'ybIGC',
    investorId: 'investor_demo',
    investorName: '王强',
    investorType: '合格个人投资者',
    walletAddress: '0x8626...1199',
    chainId: 'ethereum',
    amount: 10000,
    currency: 'USD',
    nav: 1,
    shares: 10000,
    txHash: '0x98cf8036c4e81f2f0e47a6f9c2890d9aef7a63ee20',
    signedAt: '2026-05-30 10:20',
    completedAt: '2026-05-30 10:24',
    preAgreementId: 'PRE-ybIGC-20260530-001',
    shareAgreementId: 'SHA-ybIGC-20260530-001',
    agreementBody: '投资者确认已充分阅读产品说明书、风险披露、锁仓安排及赎回规则。投资者同意平台、持牌机构和管理后台对本协议进行合规留存，并接受链上交易结果作为份额确认依据。',
    investorSignatureDataUrl: '',
    investorSignatoryName: '王强',
    paymentMethod: 'extension',
    licensedInstitution: '香港虚拟资产服务有限公司',
    adminVisible: true,
  },
  {
    id: 'agreement_demo_002',
    subscriptionId: 'sub_demo_002',
    assetId: '1c',
    assetName: '投资级公司债券基金',
    assetCode: 'ybIGC',
    investorId: 'user_accredited_demo',
    investorName: 'zhangwei',
    investorType: '合格个人投资者',
    walletAddress: '0x71C7...976F',
    chainId: 'ethereum',
    amount: 25000,
    currency: 'USD',
    nav: 1,
    shares: 25000,
    txHash: '0x68af9036c4e81f2f0e47a6f9c2890d9aef7a63ee89',
    signedAt: '2026-05-29 14:08',
    completedAt: '2026-05-29 14:12',
    preAgreementId: 'PRE-ybIGC-20260529-002',
    shareAgreementId: 'SHA-ybIGC-20260529-002',
    agreementBody: '投资者确认已完成本次认购的资金来源核验、风险披露阅读及签署，认购份额以链上支付成功哈希为准，平台同步归档认购协议与份额协议书用于审计与合规留存。',
    investorSignatureDataUrl: '',
    investorSignatoryName: 'zhangwei',
    paymentMethod: 'mobile',
    licensedInstitution: '香港虚拟资产服务有限公司',
    adminVisible: true,
  },
  {
    id: 'agreement_demo_investor_starrysea_001',
    subscriptionId: 'sub_demo_starrysea_001',
    assetId: 'p1',
    assetName: '全球美元货币市场基金',
    assetCode: 'MMF-USD',
    investorId: 'investor_demo_retail',
    investorName: '周悦宁',
    investorType: '合格个人投资者',
    walletAddress: '0x71C7...976F',
    chainId: 'ethereum',
    amount: 50000,
    currency: 'USD',
    nav: 1.0234,
    shares: 48858,
    txHash: '0x71c7656ec7ab88b098defb751b7401b5f6d8976f20260531',
    signedAt: '2026-05-31 11:12',
    completedAt: '2026-05-31 11:18',
    preAgreementId: 'PRE-MMFUSD-20260531-DEMO',
    shareAgreementId: 'SHA-MMFUSD-20260531-DEMO',
    agreementBody: '投资者确认已完成合格投资者认证、风险披露阅读、钱包白名单核验和认购协议签署。本记录用于技术演示固定账号的协议归档与份额确认展示。',
    investorSignatureDataUrl: '',
    investorSignatoryName: '周悦宁',
    paymentMethod: 'extension',
    licensedInstitution: '香港虚拟资产服务有限公司',
    adminVisible: true,
  },
  {
    id: 'agreement_demo_003',
    subscriptionId: 'sub_demo_003',
    assetId: '1c',
    assetName: '投资级公司债券基金',
    assetCode: 'ybIGC',
    investorId: 'user_accredited_demo',
    investorName: 'zhangwei',
    investorType: '合格个人投资者',
    walletAddress: '0x71C7...976F',
    chainId: 'ethereum',
    amount: 18000,
    currency: 'USD',
    nav: 1,
    shares: 18000,
    txHash: '0x77bf9036c4e81f2f0e47a6f9c2890d9aef7a63aa33',
    signedAt: '2026-05-28 11:22',
    completedAt: '2026-05-28 11:26',
    preAgreementId: 'PRE-ybIGC-20260528-003',
    shareAgreementId: 'SHA-ybIGC-20260528-003',
    agreementBody: '投资者确认本次追加认购仍适用同一产品风险披露条款，且已完成钱包签名授权。平台按认购批次生成独立份额协议书并保留追溯记录。',
    investorSignatureDataUrl: '',
    investorSignatoryName: 'zhangwei',
    paymentMethod: 'extension',
    licensedInstitution: '香港虚拟资产服务有限公司',
    adminVisible: true,
  },
  {
    id: 'agreement_demo_004',
    subscriptionId: 'sub_demo_004',
    assetId: 'p1',
    assetName: '全球美元货币市场基金',
    assetCode: 'MMF-USD',
    investorId: 'user_institutional_demo',
    investorName: '北京创新资本',
    investorType: '合格机构投资者',
    walletAddress: '0x3A5b...8C4D',
    chainId: 'ethereum',
    amount: 300000,
    currency: 'USD',
    nav: 1.0234,
    shares: 293140,
    txHash: '0x9fbc8036c4e81f2f0e47a6f9c2890d9aef7a63cc55',
    signedAt: '2026-05-27 10:12',
    completedAt: '2026-05-27 10:18',
    preAgreementId: 'PRE-MMFUSD-20260527-001',
    shareAgreementId: 'SHA-MMFUSD-20260527-001',
    agreementBody: '机构投资者确认已完成 KYB、UBO 穿透、资产验证及风险测评，授权签字人已代表本机构签署本次认购协议。平台依据链上支付结果生成独立份额协议书，并同步归档至持牌机构和管理后台。',
    investorSignatureDataUrl: '',
    investorSignatoryName: '王建国',
    paymentMethod: 'mobile',
    licensedInstitution: '香港虚拟资产服务有限公司',
    adminVisible: true,
  },
  {
    id: 'agreement_demo_005',
    subscriptionId: 'sub_demo_005',
    assetId: 'p1',
    assetName: '全球美元货币市场基金',
    assetCode: 'MMF-USD',
    investorId: 'user_institutional_demo',
    investorName: '北京创新资本',
    investorType: '合格机构投资者',
    walletAddress: '0x3A5b...8C4D',
    chainId: 'ethereum',
    amount: 220000,
    currency: 'USD',
    nav: 1.0236,
    shares: 214920,
    txHash: '0x8abc9036c4e81f2f0e47a6f9c2890d9aef7a639944',
    signedAt: '2026-05-24 16:36',
    completedAt: '2026-05-24 16:42',
    preAgreementId: 'PRE-MMFUSD-20260524-002',
    shareAgreementId: 'SHA-MMFUSD-20260524-002',
    agreementBody: '本机构确认本次追加认购沿用同一资产的合规披露与投资限制，授权签字人已完成签署并授权钱包支付。平台按认购批次生成独立份额协议书，用于持仓确认与合规审计。',
    investorSignatureDataUrl: '',
    investorSignatoryName: '王建国',
    paymentMethod: 'extension',
    licensedInstitution: '香港虚拟资产服务有限公司',
    adminVisible: true,
  },
];

function canUseStorage() {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

export function getSubscriptionAgreementRecords(): SubscriptionAgreementRecord[] {
  if (!canUseStorage()) return fallbackRecords;

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return fallbackRecords;

  try {
    const parsed = JSON.parse(raw) as SubscriptionAgreementRecord[];
    return parsed.length > 0 ? parsed : fallbackRecords;
  } catch {
    return fallbackRecords;
  }
}

export function saveSubscriptionAgreementRecord(record: SubscriptionAgreementRecord) {
  if (!canUseStorage()) return;

  const records = getSubscriptionAgreementRecords();
  const next = [record, ...records.filter(item => item.subscriptionId !== record.subscriptionId)];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function toSubscription(record: SubscriptionAgreementRecord): Subscription {
  return {
    id: record.subscriptionId,
    investorId: record.investorId,
    assetId: record.assetId,
    assetCode: record.assetCode,
    assetName: record.assetName,
    status: 'completed',
    amount: record.amount,
    currency: record.currency,
    nav: record.nav,
    shares: record.shares,
    chainId: record.chainId as Subscription['chainId'],
    txHash: record.txHash,
    quoteId: record.shareAgreementId,
    createdAt: record.completedAt,
    updatedAt: record.completedAt,
  };
}

export function getRecordForSubscription(subscriptionId: string) {
  return getSubscriptionAgreementRecords().find(record => record.subscriptionId === subscriptionId) || null;
}

export function printSubscriptionAgreement(record: SubscriptionAgreementRecord) {
  if (typeof window === 'undefined') return;

  const signatureSection = record.investorSignatureDataUrl
    ? `<img src="${record.investorSignatureDataUrl}" alt="signature" style="max-height:120px;max-width:100%;border:1px solid #d1d5db;border-radius:8px;background:#f8fafc;" />`
    : `<div style="height:120px;border:1px dashed #d1d5db;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#9ca3af;">No Signature Image</div>`;

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${record.shareAgreementId}</title>
    <style>
      body{font-family:Arial,sans-serif;margin:24px;color:#111827;line-height:1.6}
      h1{font-size:20px;margin:0 0 12px}
      h2{font-size:14px;margin:16px 0 8px}
      .card{border:1px solid #e5e7eb;border-radius:8px;padding:12px;margin-top:10px}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .key{color:#6b7280;font-size:12px}
      .val{font-size:14px;font-weight:600}
      .mono{font-family:monospace;font-size:12px;word-break:break-all}
    </style>
  </head>
  <body>
    <h1>Subscription Share Agreement</h1>
    <div class="card">
      <div class="grid">
        <div><div class="key">Share Agreement ID</div><div class="val">${record.shareAgreementId}</div></div>
        <div><div class="key">Pre Agreement ID</div><div class="val">${record.preAgreementId}</div></div>
        <div><div class="key">Investor</div><div class="val">${record.investorName}</div></div>
        <div><div class="key">Investor Type</div><div class="val">${record.investorType}</div></div>
        <div><div class="key">Asset</div><div class="val">${record.assetName}</div></div>
        <div><div class="key">Amount</div><div class="val">$${record.amount.toLocaleString()}</div></div>
        <div><div class="key">Shares</div><div class="val">${record.shares.toFixed(4)} ${record.assetCode}</div></div>
        <div><div class="key">Signed At</div><div class="val">${record.signedAt}</div></div>
      </div>
      <h2>Agreement Body</h2>
      <div>${record.agreementBody || 'Investor acknowledges reading product terms and risk disclosure. Platform archives this agreement with on-chain settlement proof.'}</div>
      <h2>Transaction Hash</h2>
      <div class="mono">${record.txHash}</div>
      <h2>Investor Signature</h2>
      ${signatureSection}
      <div class="key" style="margin-top:6px;">Signatory: ${record.investorSignatoryName || record.investorName}</div>
    </div>
    <script>
      window.addEventListener('load', () => {
        setTimeout(() => window.print(), 200);
      });
    </script>
  </body>
</html>`;

  const printWindow = window.open('', '_blank', 'width=980,height=760');
  if (!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
