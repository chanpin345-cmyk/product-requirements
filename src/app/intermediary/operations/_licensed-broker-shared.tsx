'use client';

import type { ComponentType, ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Clock, FileUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getStoredProducts, type Product } from '@/lib/product-utils';

export type WalletStatus = 'approved' | 'pending' | 'draft' | 'rejected';
export type LaunchStatus = 'document_preparing' | 'document_pending_review' | 'sfc_reviewing' | 'pending_launch_application' | 'launch_reviewing' | 'launched' | 'suspended' | 'delisted';
export type MintStatus = 'not_started' | 'pending_wallet_setup' | 'ready_to_mint' | 'minting' | 'minted';
export type WalletType = 'fundraising_primary' | 'reserve_issuer' | 'mint_receipt_broker' | 'operation_broker' | 'owner_issuer' | 'agent_broker';

export interface LicensedWallet {
  id: string;
  type: WalletType;
  label: string;
  chain: string;
  address: string;
  currency: string;
  purpose: string;
  status: WalletStatus;
  approvalFile?: string;
  updatedAt: string;
  isPrimary?: boolean;
  isActive?: boolean;
}

export interface RwaProject {
  id: string;
  assetId: string;
  name: string;
  issuer: string;
  assetCode: string;
  targetRaise: string;
  marketCap: number;
  investorCount: number;
  whitelistCount: number;
  tokenSupply: number;
  subscribedShares: number;
  pendingSubscriptionShares: number;
  launchStatus: LaunchStatus;
  expectedLaunch: string;
  mintStatus: MintStatus;
  mintNote: string;
  mintedAt?: string;
  walletPackageApprovalFile?: string;
  wallets: LicensedWallet[];
  reviewItems?: Array<{
    id: string;
    title: string;
    owner: string;
    category: string;
    summary: string;
    updatedAt: string;
    status: 'pending' | 'approved' | 'rejected';
    fileName: string;
    history: Array<{
      version: string;
      updatedAt: string;
      status: 'pending' | 'approved' | 'rejected';
      summary: string;
      isLatest: boolean;
    }>;
    discloseToInvestor?: boolean;
  }>;
}

export const STATUS_CONFIG: Record<WalletStatus, { label: string; className: string; icon: ComponentType<{ className?: string }> }> = {
  approved: { label: '已报备', className: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  pending: { label: '审核中', className: 'bg-amber-100 text-amber-700', icon: Clock },
  draft: { label: '待提交', className: 'bg-slate-100 text-slate-700', icon: FileUp },
  rejected: { label: '需补正', className: 'bg-red-100 text-red-700', icon: AlertCircle },
};

export const LAUNCH_CONFIG: Record<LaunchStatus, { label: string; className: string }> = {
  document_preparing: { label: '资料准备中', className: 'bg-blue-100 text-blue-700' },
  document_pending_review: { label: '资料待审核', className: 'bg-cyan-100 text-cyan-700' },
  sfc_reviewing: { label: '证监会审核中', className: 'bg-amber-100 text-amber-700' },
  pending_launch_application: { label: '待申请上线', className: 'bg-indigo-100 text-indigo-700' },
  launch_reviewing: { label: '上线审核中', className: 'bg-purple-100 text-purple-700' },
  launched: { label: '已上线', className: 'bg-emerald-100 text-emerald-700' },
  suspended: { label: '已暂停', className: 'bg-orange-100 text-orange-700' },
  delisted: { label: '已下线', className: 'bg-slate-100 text-slate-700' },
};

export const MINT_STATUS_CONFIG: Record<MintStatus, { label: string; className: string }> = {
  not_started: { label: '未开始', className: 'bg-slate-100 text-slate-700' },
  pending_wallet_setup: { label: '待钱包准备', className: 'bg-amber-100 text-amber-700' },
  ready_to_mint: { label: '待发起铸造', className: 'bg-blue-100 text-blue-700' },
  minting: { label: '铸造中', className: 'bg-purple-100 text-purple-700' },
  minted: { label: '已完成铸造', className: 'bg-emerald-100 text-emerald-700' },
};

export const WALLET_TYPE_META: Record<WalletType, { label: string; help: string; allowMultiple: boolean }> = {
  fundraising_primary: {
    label: '募资钱包（项目方）',
    help: '项目方募资入口，可维护多个钱包，并指定主募资钱包与副募资钱包用于收款、分账和容灾对账。',
    allowMultiple: true,
  },
  reserve_issuer: {
    label: '备用金钱包（项目方）',
    help: '项目方备用金与应急资金钱包，可维护多个钱包，并指定主备用金钱包与副备用金钱包用于手续费、垫资和应急流动性。',
    allowMultiple: true,
  },
  mint_receipt_broker: {
    label: 'RWA代币铸币接收钱包（持牌券商）',
    help: '由持牌券商维护，资产上线后首先接收份额代币。',
    allowMultiple: false,
  },
  operation_broker: {
    label: 'RWA代币运营钱包（持牌券商）',
    help: '由持牌券商维护，负责白名单、公告通知、分红发放与后续运营调度。',
    allowMultiple: false,
  },
  owner_issuer: {
    label: 'Owner权限钱包（项目方）',
    help: '项目方 Owner 权限钱包，用于保留核心治理权限与关键参数确认。',
    allowMultiple: false,
  },
  agent_broker: {
    label: 'Agent权限钱包（持牌券商）',
    help: '持牌券商 Agent 权限钱包，用于执行白名单、投资者运营与链上运营动作。',
    allowMultiple: false,
  },
};

export const INITIAL_PROJECTS: RwaProject[] = [
  {
    id: 'rwa-001',
    assetId: '6',
    name: '绿色能源基础设施基金',
    issuer: '绿源资本',
    assetCode: 'GEIF-2026',
    targetRaise: 'USD 50,000,000',
    marketCap: 33850000,
    investorCount: 268,
    whitelistCount: 392,
    tokenSupply: 50000000,
    subscribedShares: 33850000,
    pendingSubscriptionShares: 16150000,
    launchStatus: 'launched',
    expectedLaunch: '2026-06-20',
    mintStatus: 'pending_wallet_setup',
    mintNote: '管理后台已通过上线审核，资产已上线投资者门户。',
    walletPackageApprovalFile: 'GEIF_首发钱包任务包审批报备文件.pdf',
    reviewItems: [
      {
        id: 'geif-issuer-brief',
        title: '发行说明书',
        owner: '发行方',
        category: '项目基础资料',
        summary: '发行方提交的产品结构、募集规模、风险揭示与发行安排说明。',
        updatedAt: '2026-05-29 10:20',
        status: 'pending',
        fileName: 'GEIF_发行说明书_v2.pdf',
        history: [
          { version: 'v1.0', updatedAt: '2026-05-20 09:10', status: 'pending', summary: '初版发行说明书提交。', isLatest: false },
          { version: 'v2.0', updatedAt: '2026-05-29 10:20', status: 'pending', summary: '补充募集规模与风险揭示后重新提交。', isLatest: true },
        ],
      },
      {
        id: 'geif-law-opinion',
        title: '法律意见书',
        owner: '律师事务所',
        category: '法律合规',
        summary: '销售辖区、合格投资者限制、风险揭示与合规架构法律意见。',
        updatedAt: '2026-05-30 15:40',
        status: 'pending',
        fileName: 'GEIF_法律意见书.pdf',
        history: [
          { version: 'v1.0', updatedAt: '2026-05-30 15:40', status: 'pending', summary: '律师事务所完成首版法律意见上传。', isLatest: true },
        ],
      },
      {
        id: 'geif-audit-report',
        title: '估值复核报告',
        owner: '会计事务所',
        category: '审计与估值',
        summary: '估值口径、底层资产估值假设、会计复核结论与审计签章。',
        updatedAt: '2026-05-31 11:15',
        status: 'pending',
        fileName: 'GEIF_估值复核报告.pdf',
        history: [
          { version: 'v1.0', updatedAt: '2026-05-31 11:15', status: 'pending', summary: '会计事务所上传估值复核报告。', isLatest: true },
        ],
      },
      {
        id: 'geif-wallet-plan',
        title: '募资钱包与运营方案',
        owner: '持牌券商',
        category: '钱包与运营',
        summary: '主募资钱包、备用金钱包、代币运营钱包、白名单与公告通知方案。',
        updatedAt: '2026-06-01 09:50',
        status: 'pending',
        fileName: 'GEIF_钱包与运营方案.pdf',
        history: [
          { version: 'v1.0', updatedAt: '2026-06-01 09:50', status: 'pending', summary: '持牌券商上传钱包与代币运营方案。', isLatest: true },
        ],
      },
    ],
    wallets: [
      {
        id: 'w-001',
        type: 'fundraising_primary',
        label: '主募资钱包（项目方）',
        chain: 'Ethereum',
        address: '0x8f3A0D4fB9E6cA12F2aB3c45D6E7f8901234A5bC',
        currency: 'USDC',
        purpose: '项目方主募资收款地址，持牌券商负责运营对账与资金监控。',
        status: 'pending',
        updatedAt: '2026-05-28 16:20',
        isPrimary: true,
        isActive: true,
      },
      {
        id: 'w-002',
        type: 'reserve_issuer',
        label: '备用金钱包（项目方）',
        chain: 'Ethereum',
        address: '',
        currency: 'USDC',
        purpose: '项目方备用金钱包，用于应急周转、手续费及运营垫资。',
        status: 'draft',
        updatedAt: '2026-05-29 09:10',
        isActive: true,
      },
      {
        id: 'w-003',
        type: 'mint_receipt_broker',
        label: 'RWA代币铸币接收钱包（持牌券商）',
        chain: 'Ethereum',
        address: '',
        currency: 'RWA Token',
        purpose: '由持牌券商接收首发份额代币，并进入后续运营分发流程。',
        status: 'draft',
        updatedAt: '2026-05-29 11:20',
        isActive: true,
      },
      {
        id: 'w-004',
        type: 'operation_broker',
        label: 'RWA代币运营钱包（持牌券商）',
        chain: 'Ethereum',
        address: '',
        currency: 'RWA Token',
        purpose: '由持牌券商执行白名单、公告、分红与后续份额运营动作。',
        status: 'draft',
        updatedAt: '2026-05-29 11:25',
        isActive: true,
      },
      {
        id: 'w-005',
        type: 'owner_issuer',
        label: 'Owner权限钱包（项目方）',
        chain: 'Ethereum',
        address: '',
        currency: 'Owner Role',
        purpose: '项目方保留核心 Owner 治理权限，用于关键参数确认与治理授权。',
        status: 'draft',
        updatedAt: '2026-05-29 11:30',
        isActive: true,
      },
      {
        id: 'w-006',
        type: 'agent_broker',
        label: 'Agent权限钱包（持牌券商）',
        chain: 'Ethereum',
        address: '',
        currency: 'Agent Role',
        purpose: '由持牌券商执行 Agent 权限操作，负责投资者运营与链上执行。',
        status: 'draft',
        updatedAt: '2026-05-29 11:40',
        isActive: true,
      },
    ],
  },
  {
    id: 'rwa-002',
    assetId: '1',
    name: '全球美元货币市场基金',
    issuer: '富通资管',
    assetCode: 'GMMF-USD',
    targetRaise: 'USD 120,000,000',
    marketCap: 112800000,
    investorCount: 1523,
    whitelistCount: 1860,
    tokenSupply: 120000000,
    subscribedShares: 112800000,
    pendingSubscriptionShares: 7200000,
    launchStatus: 'pending_launch_application',
    expectedLaunch: '2026-06-08',
    mintStatus: 'ready_to_mint',
    mintNote: '全部钱包、权限钱包与审批材料已齐备，可由持牌券商提交管理后台上线审核。',
    walletPackageApprovalFile: 'GMMF_首发钱包任务包审批报备文件.pdf',
    reviewItems: [
      {
        id: 'gmmf-issuer-brief',
        title: '发行说明书',
        owner: '发行方',
        category: '项目基础资料',
        summary: '产品基础信息、投资范围、认购安排、风险揭示和募集说明。',
        updatedAt: '2026-06-03 10:20',
        status: 'pending',
        fileName: 'GMMF_发行说明书.pdf',
        history: [
          { version: 'v1.0', updatedAt: '2026-05-18 09:10', status: 'approved', summary: '初版发行说明书已完成预审。', isLatest: false },
          { version: 'v2.0', updatedAt: '2026-06-03 10:20', status: 'pending', summary: '补充认购安排后，待持牌券商复核最新版本。', isLatest: true },
        ],
      },
      {
        id: 'gmmf-wallet-filing',
        title: '主募资钱包报备审批文件',
        owner: '持牌券商',
        category: '钱包报备',
        summary: '主募资钱包监管报备回执、备用金钱包用途说明与审批留痕。',
        updatedAt: '2026-05-24 12:10',
        status: 'approved',
        fileName: 'GMMF_募资钱包报备回执.pdf',
        history: [
          { version: 'v1.0', updatedAt: '2026-05-24 12:10', status: 'approved', summary: '钱包报备材料已通过。', isLatest: true },
        ],
      },
    ],
    wallets: [
      {
        id: 'w-101',
        type: 'fundraising_primary',
        label: '主募资钱包（项目方）',
        chain: 'Ethereum',
        address: '0x91aBcD45eF67012aC3dE456789fABcD123456789',
        currency: 'USDC',
        purpose: '项目方主募资钱包，接收合格投资者认购款并供券商运营对账。',
        status: 'approved',
        updatedAt: '2026-05-24 11:45',
        isPrimary: true,
        isActive: true,
      },
      {
        id: 'w-102',
        type: 'reserve_issuer',
        label: '备用金钱包（项目方）',
        chain: 'Ethereum',
        address: '0xA772b4F6e8910CcD23456789ABcDef0123456789',
        currency: 'USDC',
        purpose: '项目方备用金钱包，用于运营手续费、垫资与应急流动性安排。',
        status: 'approved',
        updatedAt: '2026-05-24 12:00',
        isActive: true,
      },
      {
        id: 'w-103',
        type: 'mint_receipt_broker',
        label: 'RWA代币铸币接收钱包（持牌券商）',
        chain: 'Ethereum',
        address: '0x1222333444555666777888999000AaBbCcDdEeFf',
        currency: 'RWA Token',
        purpose: '持牌券商接收首发份额，用于后续运营转入。',
        status: 'approved',
        updatedAt: '2026-05-24 12:10',
        isActive: true,
      },
      {
        id: 'w-104',
        type: 'operation_broker',
        label: 'RWA代币运营钱包（持牌券商）',
        chain: 'Ethereum',
        address: '0x8a8B9c9D0e0F11223344556677889900AaBbCcDd',
        currency: 'RWA Token',
        purpose: '由持牌券商用于白名单同步、投资者公告、分红与后续份额运营。',
        status: 'approved',
        updatedAt: '2026-05-24 12:20',
        isActive: true,
      },
      {
        id: 'w-105',
        type: 'owner_issuer',
        label: 'Owner权限钱包（项目方）',
        chain: 'Ethereum',
        address: '0x6b6C7d7E8f8A9900112233445566778899AaBbCc',
        currency: 'Owner Role',
        purpose: '项目方 Owner 权限钱包，保留关键参数确认、治理授权与升级确认权。',
        status: 'approved',
        updatedAt: '2026-05-24 12:40',
        isActive: true,
      },
      {
        id: 'w-106',
        type: 'agent_broker',
        label: 'Agent权限钱包（持牌券商）',
        chain: 'Ethereum',
        address: '0x7c7D8e8F9a9B0011223344556677889900AaBbCc',
        currency: 'Agent Role',
        purpose: '持牌券商 Agent 权限钱包，用于执行白名单、冻结、运营公告等动作。',
        status: 'approved',
        updatedAt: '2026-05-24 12:50',
        isActive: true,
      },
    ],
  },
  {
    id: 'rwa-003',
    assetId: '4',
    name: '标普500指数ETF',
    issuer: 'Index Fund Partners',
    assetCode: 'SP500-RWA',
    targetRaise: 'USD 80,000,000',
    marketCap: 75600000,
    investorCount: 912,
    whitelistCount: 1048,
    tokenSupply: 80000000,
    subscribedShares: 75600000,
    pendingSubscriptionShares: 4400000,
    launchStatus: 'launched',
    expectedLaunch: '2026-07-10',
    mintStatus: 'minted',
    mintNote: '资产已上线，项目进入持续运营期。当前由持牌券商维护白名单、投资者运营与公告通知。',
    walletPackageApprovalFile: 'SP500_首发钱包任务包审批报备文件.pdf',
    reviewItems: [
      {
        id: 'sp500-launch-pack',
        title: '上线归档资料包',
        owner: '发行方 / 持牌券商',
        category: '上线归档',
        summary: '项目全套上线归档文件，含发行资料、钱包报备、上线确认和投资者上线申请。',
        updatedAt: '2026-05-21 16:30',
        status: 'approved',
        fileName: 'SP500_上线归档资料包.zip',
        history: [
          { version: 'v1.0', updatedAt: '2026-05-21 16:30', status: 'approved', summary: '已完成上线归档。', isLatest: true },
        ],
      },
    ],
    mintedAt: '2026-05-21 15:10',
    wallets: [
      {
        id: 'w-201',
        type: 'fundraising_primary',
        label: '主募资钱包（项目方）',
        chain: 'Base',
        address: '0x5B6c7D8e9F0011223344556677889900AaBbCdDe',
        currency: 'USDC',
        purpose: '项目方主募资入口，由持牌券商持续负责运营对账与资金监控。',
        status: 'approved',
        updatedAt: '2026-05-18 18:00',
        isPrimary: true,
        isActive: true,
      },
      {
        id: 'w-202',
        type: 'reserve_issuer',
        label: '备用金钱包（项目方）',
        chain: 'Base',
        address: '0x99887766554433221100AaBbCcDdEeFf00112233',
        currency: 'USDC',
        purpose: '项目方备用金钱包，用于运营费用与应急备用金调度。',
        status: 'approved',
        updatedAt: '2026-05-18 18:10',
        isActive: true,
      },
      {
        id: 'w-203',
        type: 'mint_receipt_broker',
        label: 'RWA代币铸币接收钱包（持牌券商）',
        chain: 'Base',
        address: '0x223344556677889900AaBbCcDdEeFf0011223344',
        currency: 'RWA Token',
        purpose: '由持牌券商接收首批首发份额代币并转入运营链路。',
        status: 'approved',
        updatedAt: '2026-05-18 18:15',
        isActive: true,
      },
      {
        id: 'w-204',
        type: 'operation_broker',
        label: 'RWA代币运营钱包（持牌券商）',
        chain: 'Base',
        address: '0x3344556677889900AaBbCcDdEeFf001122334455',
        currency: 'RWA Token',
        purpose: '由持牌券商执行白名单同步、公告通知、赎回与分红运营。',
        status: 'approved',
        updatedAt: '2026-05-18 18:20',
        isActive: true,
      },
      {
        id: 'w-205',
        type: 'owner_issuer',
        label: 'Owner权限钱包（项目方）',
        chain: 'Base',
        address: '0x44556677889900AaBbCcDdEeFf00112233445566',
        currency: 'Owner Role',
        purpose: '项目方 Owner 权限钱包，保留治理级确认权限。',
        status: 'approved',
        updatedAt: '2026-05-18 18:25',
        isActive: true,
      },
      {
        id: 'w-206',
        type: 'agent_broker',
        label: 'Agent权限钱包（持牌券商）',
        chain: 'Base',
        address: '0x556677889900AaBbCcDdEeFf0011223344556677',
        currency: 'Agent Role',
        purpose: '持牌券商 Agent 权限钱包，执行链上运营动作与投资者管理。',
        status: 'approved',
        updatedAt: '2026-05-18 18:30',
        isActive: true,
      },
    ],
  },
  {
    id: 'rwa-004',
    assetId: 'demo-wallet-pending',
    name: '湾区物流仓储收益权',
    issuer: '湾区仓储资产管理',
    assetCode: 'GBLW-2026',
    targetRaise: 'USD 35,000,000',
    marketCap: 0,
    investorCount: 0,
    whitelistCount: 0,
    tokenSupply: 35000000,
    subscribedShares: 0,
    pendingSubscriptionShares: 0,
    launchStatus: 'document_preparing',
    expectedLaunch: '2026-07-18',
    mintStatus: 'pending_wallet_setup',
    mintNote: '发行方已指派持牌券商维护首发钱包任务，当前 6 类钱包均待提交，提交后将进入持牌券商审核流转。',
    reviewItems: [
      {
        id: 'gblw-token-wallet-task',
        title: '首发钱包任务指派单',
        owner: '发行方',
        category: '钱包前置任务',
        summary: '发行方指派持牌券商维护主/副募资钱包、主/副备用金钱包、铸币接收钱包、运营钱包及权限钱包。',
        updatedAt: '2026-06-16 09:30',
        status: 'pending',
        fileName: 'GBLW_首发钱包任务指派单.pdf',
        history: [
          { version: 'v1.0', updatedAt: '2026-06-16 09:30', status: 'pending', summary: '发行方已下发钱包维护任务，等待持牌券商提交。', isLatest: true },
        ],
      },
    ],
    wallets: [
      {
        id: 'w-301',
        type: 'fundraising_primary',
        label: '主募资钱包（项目方）',
        chain: 'Ethereum',
        address: '',
        currency: 'USDC',
        purpose: '项目方主募资钱包，用于接收投资者认购资金并作为主收款对账地址。',
        status: 'draft',
        updatedAt: '2026-06-16 09:40',
        isPrimary: true,
        isActive: true,
      },
      {
        id: 'w-302',
        type: 'fundraising_primary',
        label: '副募资钱包（项目方）',
        chain: 'Ethereum',
        address: '',
        currency: 'USDC',
        purpose: '项目方副募资钱包，用于分账、容灾和特殊认购渠道收款。',
        status: 'draft',
        updatedAt: '2026-06-16 09:42',
        isPrimary: false,
        isActive: true,
      },
      {
        id: 'w-303',
        type: 'reserve_issuer',
        label: '主备用金钱包（项目方）',
        chain: 'Ethereum',
        address: '',
        currency: 'USDC',
        purpose: '项目方主备用金钱包，用于运营手续费、垫资和日常流动性安排。',
        status: 'draft',
        updatedAt: '2026-06-16 09:45',
        isPrimary: true,
        isActive: true,
      },
      {
        id: 'w-304',
        type: 'reserve_issuer',
        label: '副备用金钱包（项目方）',
        chain: 'Ethereum',
        address: '',
        currency: 'USDC',
        purpose: '项目方副备用金钱包，用于应急备用金和替代支付路径。',
        status: 'draft',
        updatedAt: '2026-06-16 09:48',
        isPrimary: false,
        isActive: true,
      },
      {
        id: 'w-305',
        type: 'mint_receipt_broker',
        label: 'RWA代币铸币接收钱包（持牌券商）',
        chain: 'Ethereum',
        address: '',
        currency: 'RWA Token',
        purpose: '持牌券商接收首发份额代币，并进入运营分发流程。',
        status: 'draft',
        updatedAt: '2026-06-16 09:50',
        isActive: true,
      },
      {
        id: 'w-306',
        type: 'operation_broker',
        label: 'RWA代币运营钱包（持牌券商）',
        chain: 'Ethereum',
        address: '',
        currency: 'RWA Token',
        purpose: '持牌券商用于白名单同步、公告通知、赎回和分红运营。',
        status: 'draft',
        updatedAt: '2026-06-16 09:52',
        isActive: true,
      },
      {
        id: 'w-307',
        type: 'owner_issuer',
        label: 'Owner权限钱包（项目方）',
        chain: 'Ethereum',
        address: '',
        currency: 'Owner Role',
        purpose: '项目方 Owner 权限钱包，用于关键参数确认、治理授权与升级确认。',
        status: 'draft',
        updatedAt: '2026-06-16 09:55',
        isActive: true,
      },
      {
        id: 'w-308',
        type: 'agent_broker',
        label: 'Agent权限钱包（持牌券商）',
        chain: 'Ethereum',
        address: '',
        currency: 'Agent Role',
        purpose: '持牌券商 Agent 权限钱包，用于执行白名单、冻结、运营公告等动作。',
        status: 'draft',
        updatedAt: '2026-06-16 09:58',
        isActive: true,
      },
    ],
  },
];

export function shortAddress(address: string) {
  if (!address) return '未维护';
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

export function isValidEvmAddress(address: string) {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

export function buildLicensedBrokerStats(projects: RwaProject[]) {
  const allWallets = projects.flatMap(project => project.wallets);
  return {
    projects: projects.length,
    approved: allWallets.filter(wallet => wallet.status === 'approved').length,
    pending: allWallets.filter(wallet => wallet.status === 'pending').length,
    incomplete: projects.reduce((sum, project) => {
      const hasPackageFile = Boolean(project.walletPackageApprovalFile || project.wallets.some(wallet => wallet.approvalFile));
      const incompleteWallets = project.wallets.filter(wallet => !wallet.address).length;
      return sum + incompleteWallets + (hasPackageFile ? 0 : 1);
    }, 0),
    marketCap: projects.reduce((sum, project) => sum + project.marketCap, 0),
    investors: projects.reduce((sum, project) => sum + project.investorCount, 0),
    whitelists: projects.reduce((sum, project) => sum + project.whitelistCount, 0),
    tokenSupply: projects.reduce((sum, project) => sum + project.tokenSupply, 0),
    subscribedShares: projects.reduce((sum, project) => sum + project.subscribedShares, 0),
    pendingSubscriptionShares: projects.reduce((sum, project) => sum + project.pendingSubscriptionShares, 0),
  };
}

export function ReadOnlyItem({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-lg border bg-white px-3 py-2.5', className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-medium text-gray-900">{children}</div>
    </div>
  );
}

// 从 getStoredProducts() 动态派生券商负责的项目。
// 取 status=issuer_handover（发行方提交待券商接管）或 serviceProviders 含 licensed_entity 的产品，
// 映射成 RwaProject 结构，合并硬编码的 INITIAL_PROJECTS 作为演示 fallback。
export function buildDynamicProjects(): RwaProject[] {
  if (typeof window === 'undefined') return INITIAL_PROJECTS;
  const products = getStoredProducts();
  const dynamic: RwaProject[] = [];

  products.forEach((product) => {
    const hasBroker = (product.serviceProviders || []).some(
      (sp) => sp.type === 'licensed_entity' && !sp.isRemoved,
    );
    const isHandover = product.status === 'issuer_handover';
    if (!hasBroker && !isHandover) return;

    // 跳过已存在于 INITIAL_PROJECTS 硬编码列表的 assetId（避免重复）
    if (INITIAL_PROJECTS.some((p) => p.assetId === product.id)) return;

    const nav = product.initialNav || 1;
    const tokenSupply = product.tokenSupply || product.totalValue || 0;
    dynamic.push({
      id: `dyn_${product.id}`,
      assetId: product.id,
      name: product.name || '未命名资产',
      issuer: product.issuerName || '未知发行方',
      assetCode: product.code || `DRAFT-${product.id}`,
      targetRaise: `${product.currency || 'USD'} ${(product.totalValue || 0).toLocaleString()}`,
      marketCap: product.totalValue || 0,
      investorCount: 0,
      whitelistCount: 0,
      tokenSupply,
      subscribedShares: 0,
      pendingSubscriptionShares: 0,
      launchStatus: 'document_preparing',
      expectedLaunch: '待券商补全',
      mintStatus: 'not_started',
      mintNote: isHandover
        ? '发行方已提交资产并指定持牌券商，待券商接管补全资料、选派中介、逐项审核后提交证监会。'
        : '项目待券商补全资料后推进上线审核流程。',
      wallets: [],
      reviewItems: [],
    });
  });

  return [...dynamic, ...INITIAL_PROJECTS];
}
