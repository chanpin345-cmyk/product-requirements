'use client';

import { useEffect, useMemo, useState } from 'react';

export type AssetSpecificFieldType = 'text' | 'number' | 'textarea';

export type AssetSpecificFieldConfig = {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  type: AssetSpecificFieldType;
  required: boolean;
  enabled: boolean;
};

export type AssetTypeStepFieldOverride = {
  fieldId: string;
  enabled?: boolean;
  required?: boolean;
  investorVisible?: boolean;
  issuerReadOnly?: boolean;
};

export type IssuanceStepFieldOption = {
  label: string;
  value: string;
  enabled?: boolean;
  description?: string;
};

export type IssuanceStepFieldEnumDisplay = 'select' | 'cards';
export type IssuanceStepFieldSelectionMode = 'single' | 'multiple';

export type IssuanceStepFieldDataType =
  | 'text'
  | 'number'
  | 'currency'
  | 'percentage'
  | 'date'
  | 'textarea'
  | 'file'
  | 'enum';

export type AssetTypeConfig = {
  id: string;
  label: string;
  labelEn: string;
  desc: string;
  iconKey: string;
  color: string;
  enabled: boolean;
  specificFields: AssetSpecificFieldConfig[];
  stepFieldOverrides?: Record<string, AssetTypeStepFieldOverride[]>;
};

export type IssuanceStepFieldConfig = {
  id: string;
  label: string;
  required: boolean;
  enabled: boolean;
  investorVisible: boolean;
  issuerReadOnly: boolean;
  dataType: IssuanceStepFieldDataType;
  unit?: string;
  description?: string;
  placeholder?: string;
  defaultValue?: string;
  options?: IssuanceStepFieldOption[];
  enumDisplay?: IssuanceStepFieldEnumDisplay;
  selectionMode?: IssuanceStepFieldSelectionMode;
  locked?: boolean;
};

export type ComplianceModuleConfig = {
  id: string;
  title: string;
  description: string;
  iconKey: string;
  color: string;
  borderColor: string;
  displayMode: 'readonly' | 'editable';
  fieldIds: string[];
};

export type IssuanceStepConfig = {
  id: number;
  title: string;
  description: string;
  iconKey: string;
  fields: IssuanceStepFieldConfig[];
  meta?: {
    roleSelections?: Array<{
      role: 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'licensed_entity';
      label: string;
      description: string;
      enabled: boolean;
      taskItems?: string[];
    }>;
    complianceModules?: ComplianceModuleConfig[];
  };
};

export type AssetAttributeConfigState = {
  assetTypes: AssetTypeConfig[];
  steps: IssuanceStepConfig[];
  updatedAt: string;
  configVersion?: number;
};

const STORAGE_KEY = 'starrysea_asset_attribute_config';
const CONFIG_VERSION = 3;

const DEFAULT_ROLE_SELECTIONS: NonNullable<NonNullable<IssuanceStepConfig['meta']>['roleSelections']> = [
  {
    role: 'law_firm',
    label: '律师事务所',
    description: '负责法律意见书、销售辖区限制与风险披露审核',
    enabled: true,
    taskItems: ['法律意见书', '销售辖区限制清单', '风险披露条款审阅意见'],
  },
  {
    role: 'accounting_firm',
    label: '会计师事务所',
    description: '负责审计、估值与财务核验',
    enabled: true,
    taskItems: ['初始审计报告', '估值复核报告', '资产负债核验清单'],
  },
  {
    role: 'security_audit_firm',
    label: '技术审计机构',
    description: '负责智能合约与系统安全审计',
    enabled: true,
    taskItems: ['智能合约审计报告', '漏洞复测报告', '权限配置检查清单'],
  },
  {
    role: 'fund_secretary',
    label: '基金秘书',
    description: '负责法定申报、NAV、分红与年化收益维护',
    enabled: true,
    taskItems: ['董事会/投决会纪要', '法定申报计划', 'NAV 维护机制说明', '年化收益披露口径'],
  },
  {
    role: 'licensed_entity',
    label: '持牌券商',
    description: '负责代币化、钱包、白名单与投资者运营',
    enabled: true,
    taskItems: ['运营托管协议', '募资钱包报备文件', '白名单同步方案', '投资者公告模板'],
  },
];

const makeField = (
  id: string,
  label: string,
  required = false,
  enabled = true,
  investorVisible = false,
  description?: string,
  dataType: IssuanceStepFieldDataType = 'text',
  unit?: string,
  issuerReadOnly = false,
  meta?: {
    placeholder?: string;
    defaultValue?: string;
    options?: IssuanceStepFieldOption[];
    enumDisplay?: IssuanceStepFieldEnumDisplay;
    selectionMode?: IssuanceStepFieldSelectionMode;
    locked?: boolean;
  },
): IssuanceStepFieldConfig => ({
  id,
  label,
  required,
  enabled,
  investorVisible,
  issuerReadOnly,
  description,
  dataType,
  unit,
  placeholder: meta?.placeholder || '',
  defaultValue: meta?.defaultValue || '',
  options: meta?.options || [],
  enumDisplay: meta?.enumDisplay || 'select',
  selectionMode: meta?.selectionMode || 'single',
  locked: meta?.locked || false,
});

const DEFAULT_TOKEN_CURRENCY_OPTIONS: IssuanceStepFieldOption[] = [
  { label: 'HKDR', value: 'HKDR', enabled: true },
  { label: 'USDC', value: 'USDC', enabled: true },
  { label: 'USDT', value: 'USDT', enabled: true },
];

const DEFAULT_TOKEN_CHAIN_OPTIONS: IssuanceStepFieldOption[] = [
  { label: 'Starrysea', value: 'starrysea', enabled: true },
  { label: 'ETH', value: 'ethereum', enabled: true },
  { label: 'BTC', value: 'bitcoin', enabled: true },
  { label: 'Polygon', value: 'polygon', enabled: true },
  { label: 'Arbitrum', value: 'arbitrum', enabled: true },
  { label: 'Optimism', value: 'optimism', enabled: true },
];

export const DEFAULT_ASSET_ATTRIBUTE_CONFIG: AssetAttributeConfigState = {
  updatedAt: '2026-06-07T00:00:00.000Z',
  configVersion: CONFIG_VERSION,
  assetTypes: [
    {
      id: 'money_market_fund',
      label: '货币市场基金',
      labelEn: 'Money Market Fund',
      desc: '投资短期国债、央票等低风险资产',
      iconKey: 'DollarSign',
      color: 'bg-blue-100 text-blue-700',
      enabled: true,
      specificFields: [
        { id: 'avgMaturity', name: 'avgMaturity', label: '平均到期期限(天)', placeholder: '如：90', type: 'number', required: true, enabled: true },
        { id: 'creditRating', name: 'creditRating', label: '信用评级', placeholder: '如：AAA', type: 'text', required: true, enabled: true },
        { id: 'fundBenchmark', name: 'fundBenchmark', label: '业绩基准', placeholder: '如：3个月美元LIBOR', type: 'text', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'fixed_income_fund',
      label: '固定收益/债券基金',
      labelEn: 'Fixed Income/Bond Fund',
      desc: '投资企业债、城投债等固定收益产品',
      iconKey: 'PieChart',
      color: 'bg-green-100 text-green-700',
      enabled: true,
      specificFields: [
        { id: 'duration', name: 'duration', label: '久期(年)', placeholder: '如：3.5', type: 'number', required: true, enabled: true },
        { id: 'creditSpread', name: 'creditSpread', label: '信用利差(bps)', placeholder: '如：150', type: 'number', required: false, enabled: true },
        { id: 'yieldToMaturity', name: 'yieldToMaturity', label: '到期收益率(%)', placeholder: '如：5.5', type: 'number', required: false, enabled: true },
        { id: 'bondRating', name: 'bondRating', label: '加权平均评级', placeholder: '如：A+', type: 'text', required: true, enabled: true },
        { id: 'defaultRate', name: 'defaultRate', label: '历史违约率(%)', placeholder: '如：0.5', type: 'number', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'equity_fund',
      label: '股票基金及ETF',
      labelEn: 'Equity Fund & ETF',
      desc: '投资上市公司股票或ETF',
      iconKey: 'TrendingUp',
      color: 'bg-purple-100 text-purple-700',
      enabled: true,
      specificFields: [
        { id: 'investmentStyle', name: 'investmentStyle', label: '投资风格', placeholder: '如：成长型、价值型、平衡型', type: 'text', required: true, enabled: true },
        { id: 'sectorAllocation', name: 'sectorAllocation', label: '行业配置', placeholder: '如：科技40%、医疗30%、消费30%', type: 'textarea', required: false, enabled: true },
        { id: 'geographicAllocation', name: 'geographicAllocation', label: '地区配置', placeholder: '如：美国60%、欧洲20%、亚太20%', type: 'textarea', required: false, enabled: true },
        { id: 'dividendYield', name: 'dividendYield', label: '股息率(%)', placeholder: '如：2.5', type: 'number', required: false, enabled: true },
        { id: 'peRatio', name: 'peRatio', label: '加权市盈率', placeholder: '如：18.5', type: 'number', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'equity_token',
      label: '公司股权',
      labelEn: 'Corporate Equity',
      desc: '公司股权代币化发行',
      iconKey: 'Building2',
      color: 'bg-amber-100 text-amber-700',
      enabled: true,
      specificFields: [
        { id: 'companyName', name: 'companyName', label: '公司名称', placeholder: '如：XX科技有限公司', type: 'text', required: true, enabled: true },
        { id: 'shareClass', name: 'shareClass', label: '股份类别', placeholder: '如：普通股、优先股', type: 'text', required: true, enabled: true },
        { id: 'totalShares', name: 'totalShares', label: '总股本', placeholder: '如：100000000', type: 'number', required: false, enabled: true },
        { id: 'valuation', name: 'valuation', label: '最新估值', placeholder: '如：500000000', type: 'number', required: false, enabled: true },
        { id: 'votingRights', name: 'votingRights', label: '投票权说明', placeholder: '如：每股一票', type: 'textarea', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'finance_lease',
      label: '融资租赁资产',
      labelEn: 'Finance Lease',
      desc: '设备融资租赁资产包',
      iconKey: 'FileText',
      color: 'bg-teal-100 text-teal-700',
      enabled: true,
      specificFields: [
        { id: 'equipmentType', name: 'equipmentType', label: '设备类型', placeholder: '如：医疗设备、IT设备、工程机械', type: 'text', required: true, enabled: true },
        { id: 'leaseCount', name: 'leaseCount', label: '租赁合同数量', placeholder: '如：500', type: 'number', required: true, enabled: true },
        { id: 'avgLeaseTerm', name: 'avgLeaseTerm', label: '平均租赁期限(月)', placeholder: '如：36', type: 'number', required: false, enabled: true },
        { id: 'defaultRate', name: 'defaultRate', label: '历史违约率(%)', placeholder: '如：1.2', type: 'number', required: false, enabled: true },
        { id: 'recoveryRate', name: 'recoveryRate', label: '回收率(%)', placeholder: '如：85', type: 'number', required: false, enabled: true },
        { id: 'lesseeInfo', name: 'lesseeInfo', label: '承租人概况', placeholder: '行业分布、地区分布等', type: 'textarea', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'private_equity',
      label: '其他非标准化资产',
      labelEn: 'Private/Alternative Assets',
      desc: '其他非标准化另类投资资产',
      iconKey: 'Bitcoin',
      color: 'bg-rose-100 text-rose-700',
      enabled: true,
      specificFields: [
        { id: 'assetCategory', name: 'assetCategory', label: '资产类别', placeholder: '如：艺术品、碳信用、知识产权', type: 'text', required: true, enabled: true },
        { id: 'valuationMethod', name: 'valuationMethod', label: '估值方法', placeholder: '如：市场法、收益法、成本法', type: 'text', required: false, enabled: true },
        { id: 'liquidityLevel', name: 'liquidityLevel', label: '流动性等级', placeholder: '如：低、中、高', type: 'text', required: false, enabled: true },
        { id: 'exitStrategy', name: 'exitStrategy', label: '退出策略', placeholder: '如：二级市场转让、到期赎回', type: 'textarea', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'private_credit',
      label: '私募信贷',
      labelEn: 'Private Credit',
      desc: '私人贷款、应收账款融资等',
      iconKey: 'Wallet',
      color: 'bg-indigo-100 text-indigo-700',
      enabled: true,
      specificFields: [
        { id: 'loanType', name: 'loanType', label: '贷款类型', placeholder: '如：企业过桥贷、供应链金融、消费贷', type: 'text', required: true, enabled: true },
        { id: 'avgLoanSize', name: 'avgLoanSize', label: '平均贷款规模', placeholder: '如：5000000', type: 'number', required: false, enabled: true },
        { id: 'loanCount', name: 'loanCount', label: '贷款数量', placeholder: '如：200', type: 'number', required: false, enabled: true },
        { id: 'weightedAvgRate', name: 'weightedAvgRate', label: '加权平均利率(%)', placeholder: '如：12.5', type: 'number', required: false, enabled: true },
        { id: 'weightedAvgTerm', name: 'weightedAvgTerm', label: '加权平均期限(月)', placeholder: '如：18', type: 'number', required: false, enabled: true },
        { id: 'defaultRate', name: 'defaultRate', label: '历史违约率(%)', placeholder: '如：2.5', type: 'number', required: false, enabled: true },
        { id: 'creditGrade', name: 'creditGrade', label: '信用等级分布', placeholder: '如：AAA 20%、AA 30%、A 50%', type: 'textarea', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'real_estate_fund',
      label: '不动产基金',
      labelEn: 'Real Estate Fund',
      desc: '投资商业地产、REITs等',
      iconKey: 'Home',
      color: 'bg-emerald-100 text-emerald-700',
      enabled: true,
      specificFields: [
        { id: 'propertyType', name: 'propertyType', label: '物业类型', placeholder: '如：写字楼、零售、工业地产', type: 'text', required: true, enabled: true },
        { id: 'geographicAllocation', name: 'geographicAllocation', label: '地理分布', placeholder: '如：一线城市60%、二线城市40%', type: 'textarea', required: false, enabled: true },
        { id: 'occupancyRate', name: 'occupancyRate', label: '出租率(%)', placeholder: '如：95', type: 'number', required: false, enabled: true },
        { id: 'NOIYield', name: 'NOIYield', label: '净经营收入收益率(%)', placeholder: '如：6.5', type: 'number', required: false, enabled: true },
        { id: 'leaseExpiry', name: 'leaseExpiry', label: '加权租约到期年限', placeholder: '如：5.2', type: 'number', required: false, enabled: true },
        { id: 'appraisalReport', name: 'appraisalReport', label: '最新估值报告', placeholder: '估值机构名称', type: 'text', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'private_company_equity',
      label: '非上市公司股权',
      labelEn: 'Private Company Equity',
      desc: '非上市公司股权代币化，如Pre-IPO股权',
      iconKey: 'Building2',
      color: 'bg-amber-100 text-amber-700',
      enabled: true,
      specificFields: [
        { id: 'companyName', name: 'companyName', label: '公司名称', placeholder: '如：XX科技有限公司', type: 'text', required: true, enabled: true },
        { id: 'companyStage', name: 'companyStage', label: '公司阶段', placeholder: '如：Pre-IPO、成长期、成熟期', type: 'text', required: false, enabled: true },
        { id: 'industry', name: 'industry', label: '所属行业', placeholder: '如：人工智能、生物医药', type: 'text', required: false, enabled: true },
        { id: 'lastValuation', name: 'lastValuation', label: '最新估值', placeholder: '如：2000000000', type: 'number', required: false, enabled: true },
        { id: 'shareClass', name: 'shareClass', label: '股份类别', placeholder: '如：优先股、普通股', type: 'text', required: true, enabled: true },
        { id: 'transferRestriction', name: 'transferRestriction', label: '转让限制', placeholder: '如：锁定期12个月', type: 'textarea', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
    {
      id: 'private_fund_equity',
      label: '私募基金股权',
      labelEn: 'Private Fund Equity',
      desc: '私募基金份额代币化，如PE/VC基金份额',
      iconKey: 'TrendingUp',
      color: 'bg-violet-100 text-violet-700',
      enabled: true,
      specificFields: [
        { id: 'fundName', name: 'fundName', label: '基金名称', placeholder: '如：XX全球私募股权基金 I', type: 'text', required: true, enabled: true },
        { id: 'fundType', name: 'fundType', label: '基金类型', placeholder: '如：PE、VC、母基金', type: 'text', required: false, enabled: true },
        { id: 'fundSize', name: 'fundSize', label: '基金规模', placeholder: '如：500000000', type: 'number', required: false, enabled: true },
        { id: 'vintage', name: 'vintage', label: '成立年份', placeholder: '如：2023', type: 'number', required: false, enabled: true },
        { id: 'targetIRR', name: 'targetIRR', label: '目标IRR(%)', placeholder: '如：18', type: 'number', required: false, enabled: true },
        { id: 'gpName', name: 'gpName', label: 'GP/管理公司', placeholder: '如：XX资本管理有限公司', type: 'text', required: false, enabled: true },
        { id: 'transferRestriction', name: 'transferRestriction', label: '转让限制', placeholder: '如：锁定期24个月', type: 'textarea', required: false, enabled: true },
      ],
      stepFieldOverrides: {},
    },
  ],
  steps: [
    {
      id: 1,
      title: '资产概况',
      description: '选择您要发行的资产类型，并填写对外展示的基础概况',
      iconKey: 'Building2',
      fields: [
        makeField('assetType', '资产类型', true, true, true, '控制发行方可选择的RWA产品类型'),
        makeField('name', '资产名称', true, true, true, undefined, 'text', undefined, false, {
          placeholder: '例如：全球美元货币市场基金',
          defaultValue: '亚太美元货币市场基金 2026',
        }),
        makeField('bannerImage', 'Banner宣传图', false, true, true, '用于投资者门户产品详情页顶部的宣传横幅图片', 'file'),
      ],
    },
    {
      id: 2,
      title: '底层资产',
      description: '把底层资产、属地、资产规模和资产配置集中放在一起',
      iconKey: 'Coins',
      fields: [
        makeField('underlyingAsset', '底层资产', true, true, true, undefined, 'textarea', undefined, false, {
          placeholder: '例如：亚太地区投资级短期商业票据、国债与银行存单组合',
          defaultValue: '亚太地区投资级短期商业票据、国债与银行存单组合',
        }),
        makeField('underlyingAssetJurisdiction', '底层资产法律属地', true, true, true, undefined, 'text', undefined, false, {
          placeholder: '例如：香港',
          defaultValue: '香港',
        }),
        makeField('totalValue', '底层资产总规模', true, true, true, undefined, 'currency', 'USD', false, {
          placeholder: '如：50000000',
          defaultValue: '50000000',
        }),
        makeField('manager', '基金管理人', false, true, false, undefined, 'text', undefined, false, {
          placeholder: '基金管理人名称',
          defaultValue: '环球资产管理有限公司',
        }),
        makeField('managerLicense', '资产管理人牌照号', false, true, false, undefined, 'text', undefined, false, {
          placeholder: '例如：CIMA Asset Manager License No. RWA-2023-001234',
        }),
        makeField('managerAum', '资产管理人AUM', false, true, false, undefined, 'currency', 'USD', false, {
          placeholder: '如：520000000',
        }),
        makeField('managerEstablished', '资产管理人成立时间', false, true, false, undefined, 'date', undefined, false, {
          placeholder: '选择成立日期',
          defaultValue: '2018-06-15',
        }),
        makeField('managerRating', '资产管理人评级', false, true, false, undefined, 'text', undefined, false, {
          placeholder: '例如：AA',
        }),
        makeField('custodian', '资产托管方', false, true, false, undefined, 'text', undefined, false, {
          placeholder: '资产托管机构名称',
        }),
        makeField('custodianLicense', '托管机构牌照号', false, true, false, undefined, 'text', undefined, false, {
          placeholder: '例如：Qualified Custodian License No. QC-2020-567890',
        }),
        makeField('custodianAssetSafeguard', '资产保障措施', false, true, false, undefined, 'textarea', undefined, false, {
          placeholder: '描述资产托管保障措施，如分账托管、隔离账户等',
        }),
        makeField('auditor', '审计机构', false, true, false, undefined, 'text', undefined, false, {
          placeholder: '审计机构名称',
          defaultValue: '普华永道会计师事务所',
        }),
        makeField('auditorReport', '审计报告说明', false, true, false, undefined, 'textarea', undefined, false, {
          placeholder: '描述审计范围、审计周期等',
        }),
        makeField('auditorLastAuditDate', '最近审计日期', false, true, false, undefined, 'date', undefined, false, {
          placeholder: '选择最近审计日期',
        }),
        makeField('assetAllocation', '资产配置明细', false, true, true),
        makeField('maturity', '封闭期/到期期限', false, true, true, undefined, 'date', undefined, false, {
          placeholder: '选择到期日',
          defaultValue: '2027-12-31',
        }),
        makeField('assetSpecificFields', '资产类型专属字段', false, true, true, '按资产类型展示不同字段组合', 'textarea'),
      ],
    },
    {
      id: 3,
      title: '代币参数',
      description: '把代币符号、发行总量、部署链、分链发行量、计价货币和认购参数集中放在一起',
      iconKey: 'Shield',
      fields: [
        makeField('ticker', '代币符号', true, true, false, undefined, 'text', undefined, false, {
          placeholder: '例如：ybUSDC',
          defaultValue: 'APMMF26',
        }),
        makeField('tokenSupply', '代币发行总量', true, true, true, undefined, 'number', '份', false, {
          placeholder: '如：50000000',
          defaultValue: '50000000',
        }),
        makeField('tokenUnitDescription', '代币展示单位说明', false, true, true, undefined, 'text', undefined, false, {
          placeholder: '例如：每份代表 1 份基金单位',
        }),
        makeField('currency', '计价货币', true, true, true, undefined, 'text', undefined, false, {
          defaultValue: 'HKDR',
          options: DEFAULT_TOKEN_CURRENCY_OPTIONS,
          enumDisplay: 'cards',
          selectionMode: 'multiple',
        }),
        makeField('chains', '部署链', true, true, true, undefined, 'text', undefined, false, {
          defaultValue: 'ethereum',
          options: DEFAULT_TOKEN_CHAIN_OPTIONS,
        }),
        makeField('chainAllocationSummary', '分链发行量配置', false, true, true, undefined, 'textarea', undefined, false, {
          placeholder: '多链部署时，按链填写各自发行量',
        }),
        makeField('minSubscription', '最低申购', false, true, true, undefined, 'currency', 'USD', false, {
          placeholder: '如：1000',
          defaultValue: '1000',
        }),
        makeField('maxSubscription', '最高申购', false, true, true, undefined, 'currency', 'USD', false, {
          placeholder: '如：5000000',
          defaultValue: '5000000',
        }),
        makeField('description', '资产描述', false, true, true, undefined, 'textarea', undefined, false, {
          placeholder: '描述该资产的对外展示信息、投资逻辑、发行目标等...',
          defaultValue: '聚焦亚太地区高评级短期债务工具,提供稳定收益与高流动性,适合机构与合格个人投资者配置流动性头寸。',
        }),
      ],
    },
    {
      id: 4,
      title: '合规配置',
      description: '配置投资者准入、持仓限制、黑名单等合规规则',
      iconKey: 'ShieldCheck',
      meta: {
        complianceModules: [
          {
            id: 'module_a',
            title: '模块 A · 投资者准入',
            description: '配置投资者的 KYC 等级、国籍准入、类型和风险承受等级',
            iconKey: 'Users',
            color: 'bg-blue-500',
            borderColor: 'border-blue-200',
            displayMode: 'editable',
            fieldIds: ['riskLevel', 'nationalityList', 'investorTypes'],
          },
          {
            id: 'module_b',
            title: '模块 B · 持仓 / 申购数量限制',
            description: '配置发行方在投资者准入、申购数量、持仓数量上的限制项',
            iconKey: 'TrendingUp',
            color: 'bg-emerald-500',
            borderColor: 'border-emerald-200',
            displayMode: 'editable',
            fieldIds: ['holdingLimits', 'complianceMinSubscription', 'complianceMaxSubscription', 'complianceMaxHoldingPerInvestor', 'complianceMaxInvestorCount'],
          },
          {
            id: 'module_c',
            title: '模块 C · 黑名单列表',
            description: '系统强制接入 AML / 制裁名单，仅展示，不在发行方流程中修改',
            iconKey: 'AlertTriangle',
            color: 'bg-rose-500',
            borderColor: 'border-rose-200',
            displayMode: 'readonly',
            fieldIds: ['blacklists'],
          },
        ],
      },
      fields: [
        makeField('investorTypes', '允许的投资者类型', true, true, false, undefined, 'text', undefined, false, {
          defaultValue: 'accredited',
          selectionMode: 'single',
          locked: true,
          options: [
            { label: '合格投资者', value: 'accredited', description: '仅面向合格投资者发售' },
          ],
          enumDisplay: 'cards',
        }),
        makeField('riskLevel', '风险等级', true, true, false, undefined, 'text', undefined, false, {
          defaultValue: 'low',
          options: [
            { label: '低风险', value: 'low', description: '本金损失概率极低，适合保守型投资者' },
            { label: '中风险', value: 'medium', description: '有一定波动但可控，适合稳健型投资者' },
            { label: '高风险', value: 'high', description: '本金可能发生较大损失，适合进取型投资者' },
          ],
          enumDisplay: 'cards',
        }),
        makeField('nationalityList', '国籍准入策略', false, true, false, undefined, 'text', undefined, false, {
          defaultValue: 'HK,SG,AE',
          selectionMode: 'multiple',
          options: [
            { label: '香港', value: 'HK', description: '中国香港特别行政区' },
            { label: '新加坡', value: 'SG', description: '新加坡共和国' },
            { label: '瑞士', value: 'CH', description: '瑞士联邦' },
            { label: '阿联酋', value: 'AE', description: '阿拉伯联合酋长国' },
            { label: '英国', value: 'GB', description: '英国' },
            { label: '日本', value: 'JP', description: '日本' },
            { label: '美国', value: 'US', description: '美利坚合众国' },
            { label: '德国', value: 'DE', description: '德国' },
            { label: '法国', value: 'FR', description: '法国' },
            { label: '卢森堡', value: 'LU', description: '卢森堡大公国' },
            { label: '开曼群岛', value: 'KY', description: '开曼群岛' },
            { label: '澳大利亚', value: 'AU', description: '澳大利亚联邦' },
            { label: '韩国', value: 'KR', description: '大韩民国' },
            { label: '沙特阿拉伯', value: 'SA', description: '沙特阿拉伯王国' },
          ],
          enumDisplay: 'cards',
        }),
        makeField('holdingLimits', '持仓/申购数量限制', false, true, false),
        makeField('complianceMinSubscription', '单次最小购买量', false, true, true, undefined, 'currency', 'USD', false, {
          placeholder: '如：1000',
          defaultValue: '1000',
        }),
        makeField('complianceMaxSubscription', '单次最大购买量', false, true, true, undefined, 'currency', 'USD', false, {
          placeholder: '如：5000000',
          defaultValue: '5000000',
        }),
        makeField('complianceMaxHoldingPerInvestor', '单投资者最大持仓', false, true, true, undefined, 'currency', 'USD', false, {
          placeholder: '如：5000000',
          defaultValue: '5000000',
        }),
        makeField('complianceMaxInvestorCount', '最大投资者数量', false, true, true, undefined, 'number', '人', false, {
          placeholder: '如：500',
          defaultValue: '500',
        }),
        makeField('blacklists', '黑名单模块', false, true, false, undefined, 'text', undefined, true),
      ],
    },
    {
      id: 5,
      title: '参与角色配置',
      description: '配置哪些中介机构角色可以参与该 RWA 资产发行流程，并在提交后自动生成对应协作任务',
      iconKey: 'FileText',
      meta: {
        roleSelections: [
          { role: 'law_firm', label: '律师事务所', description: '负责法律意见书、销售辖区限制与风险披露审核', enabled: true },
          { role: 'accounting_firm', label: '会计师事务所', description: '负责审计、估值与财务核验', enabled: true },
          { role: 'security_audit_firm', label: '技术审计机构', description: '负责智能合约与系统安全审计', enabled: true },
          { role: 'fund_secretary', label: '基金秘书', description: '负责法定申报、NAV、分红与年化收益维护', enabled: true },
          { role: 'licensed_entity', label: '持牌券商', description: '负责代币化、钱包、白名单与投资者运营', enabled: true },
        ],
      },
      fields: [
        makeField('selectedServiceProviders', '可参与中介机构角色', true, true, false, '选择该资产发行流程允许参与的中介机构角色'),
        makeField('issuanceSummary', '资产发行摘要', false, true, true, undefined, 'textarea'),
      ],
    },
    {
      id: 6,
      title: '参与方交付',
      description: '查看发行方提交后各参与方将分别在各自后台维护和上传的资料',
      iconKey: 'File',
      fields: [
        makeField('deliverableOverview', '参与方交付说明', false, true),
        makeField('deliverableMatrix', '按角色交付清单', false, true),
        makeField('workflowNotice', '流程提示', false, true),
      ],
    },
  ],
};

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_ASSET_ATTRIBUTE_CONFIG)) as AssetAttributeConfigState;
}

function normalizeField(
  field: IssuanceStepFieldConfig,
  fallback?: IssuanceStepFieldConfig,
): IssuanceStepFieldConfig {
  const investorVisibleMigrationFieldIds = new Set([
    'totalValue',
    'tokenUnitDescription',
    'chainAllocationSummary',
    'maxSubscription',
    'complianceMinSubscription',
    'complianceMaxSubscription',
    'complianceMaxHoldingPerInvestor',
    'complianceMaxInvestorCount',
    'issuanceSummary',
  ]);
  const investorVisible =
    investorVisibleMigrationFieldIds.has(field.id)
      ? (field.investorVisible ?? fallback?.investorVisible ?? true)
      : (field.investorVisible ?? fallback?.investorVisible ?? false);

  return {
    ...(fallback ?? {}),
    ...field,
    investorVisible,
    issuerReadOnly: field.issuerReadOnly ?? fallback?.issuerReadOnly ?? false,
    placeholder: field.placeholder ?? fallback?.placeholder ?? '',
    defaultValue: field.defaultValue ?? fallback?.defaultValue ?? '',
    options: (Array.isArray(field.options) && field.options.length > 0
      ? field.options
      : fallback?.options ?? []).map((option) => ({
      ...option,
      enabled: option.enabled ?? true,
    })),
    enumDisplay: field.enumDisplay ?? fallback?.enumDisplay ?? 'select',
    selectionMode: field.selectionMode ?? fallback?.selectionMode ?? 'single',
  };
}

const MOVED_STEP_FIELD_TARGETS: Record<string, number> = {
  chains: 3,
  chainAllocationSummary: 3,
  selectedServiceProviders: 5,
};

function normalizeStepFieldPlacement(steps: IssuanceStepConfig[]) {
  return steps.map((step) => {
    const movedInFields = steps
      .flatMap((sourceStep) =>
        (sourceStep.fields || []).filter(
          (field) =>
            sourceStep.id !== step.id &&
            MOVED_STEP_FIELD_TARGETS[field.id] === step.id,
        ),
      );

    const ownFields = (step.fields || []).filter((field) => {
      const targetStepId = MOVED_STEP_FIELD_TARGETS[field.id];
      return !targetStepId || targetStepId === step.id;
    });

    const nextFields = [...ownFields];
    movedInFields.forEach((field) => {
      if (!nextFields.some((item) => item.id === field.id)) {
        nextFields.push(field);
      }
    });

    return {
      ...step,
      fields: nextFields,
    };
  });
}

function normalizeStepMeta(step: IssuanceStepConfig, fallback: IssuanceStepConfig) {
  const next = {
    ...step,
  };

  if (step.id === 3) {
    const shouldMigrateTitle =
      !step.title ||
      step.title === '代币参数';
    if (shouldMigrateTitle) {
      next.title = fallback.title;
    }

    const shouldMigrateDescription =
      !step.description ||
      step.description === '把代币符号、发行总量、计价货币、认购参数集中放在一起';
    if (shouldMigrateDescription) {
      next.description = fallback.description;
    }
  }

  if (step.id === 5) {
    const shouldMigrateTitle =
      !step.title ||
      step.title === '部署设置';
    if (shouldMigrateTitle) {
      next.title = fallback.title;
    }

    const shouldMigrateDescription =
      !step.description ||
      step.description === '选择部署链与上线网络，不再填写发行管理合约地址';
    if (shouldMigrateDescription) {
      next.description = fallback.description;
    }

    const fallbackRoles = fallback.meta?.roleSelections || DEFAULT_ROLE_SELECTIONS;
    const currentRoles = step.meta?.roleSelections || [];
    const roleMap = new Map(currentRoles.map((item) => [item.role, item] as const));
    next.meta = {
      ...(fallback.meta || {}),
      ...(step.meta || {}),
      roleSelections: fallbackRoles.map((defaultRole) => {
        const currentRole = roleMap.get(defaultRole.role);
        return currentRole
          ? {
              ...defaultRole,
              ...currentRole,
              role: defaultRole.role,
              taskItems: currentRole.taskItems?.length ? currentRole.taskItems : defaultRole.taskItems,
            }
          : defaultRole;
      }),
    };
  }

  if (step.id === 4) {
    const fallbackModules = fallback.meta?.complianceModules || [];
    const currentModules = step.meta?.complianceModules || [];
    if (fallbackModules.length > 0 && !currentModules.length) {
      next.meta = {
        ...(next.meta || {}),
        complianceModules: fallbackModules,
      };
    }
  }

  return next;
}

function normalizeAssetTypeOverrides(assetTypes: AssetTypeConfig[]) {
  return assetTypes.map((assetType) => {
    const overrides = assetType.stepFieldOverrides ?? {};
    const nextOverrides: Record<string, AssetTypeStepFieldOverride[]> = {};

    Object.entries(overrides).forEach(([stepId, items]) => {
      items.forEach((item) => {
        const targetStepId = MOVED_STEP_FIELD_TARGETS[item.fieldId] ?? Number(stepId);
        const targetKey = String(targetStepId);
        if (!nextOverrides[targetKey]) {
          nextOverrides[targetKey] = [];
        }
        if (!nextOverrides[targetKey].some((existing) => existing.fieldId === item.fieldId)) {
          nextOverrides[targetKey].push(item);
        }
      });
    });

    return {
      ...assetType,
      stepFieldOverrides: nextOverrides,
    };
  });
}

function sanitizeConfig(input: AssetAttributeConfigState | null | undefined): AssetAttributeConfigState {
  if (!input) return cloneDefaults();
  const defaults = cloneDefaults();
  const normalizedInputSteps = Array.isArray(input.steps)
    ? normalizeStepFieldPlacement(input.steps)
    : defaults.steps;

  return {
    updatedAt: input.updatedAt || new Date().toISOString(),
    assetTypes:
      Array.isArray(input.assetTypes) && input.assetTypes.length
        ? normalizeAssetTypeOverrides(input.assetTypes)
        : defaults.assetTypes,
    steps:
      Array.isArray(normalizedInputSteps) && normalizedInputSteps.length
          ? defaults.steps.map((defaultStep) => {
            const currentStep = normalizedInputSteps.find((step) => step.id === defaultStep.id);
            if (!currentStep) {
              return defaultStep;
            }

            const normalizedFields = Array.isArray(currentStep.fields)
              ? currentStep.fields.map((field) => {
                  const defaultField = defaultStep.fields.find((item) => item.id === field.id);
                  return normalizeField(field, defaultField);
                })
              : [];

            const missingDefaultFields = defaultStep.fields
              .filter((field) => !normalizedFields.some((currentField) => currentField.id === field.id))
              .map((field) => normalizeField(field, field));

            return normalizeStepMeta({
              ...defaultStep,
              ...currentStep,
              fields: [...normalizedFields, ...missingDefaultFields],
            }, defaultStep);
          })
        : defaults.steps,
  };
}

function persistSanitizedConfigIfNeeded(
  rawValue: string | null,
  sanitized: AssetAttributeConfigState,
) {
  if (typeof window === 'undefined') return;
  const nextRaw = JSON.stringify({
    ...sanitized,
    updatedAt: sanitized.updatedAt || new Date().toISOString(),
  });
  if (rawValue !== nextRaw) {
    window.localStorage.setItem(STORAGE_KEY, nextRaw);
  }
}

export function getStoredAssetAttributeConfig(): AssetAttributeConfigState {
  if (typeof window === 'undefined') {
    return cloneDefaults();
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const defaults = cloneDefaults();
    persistSanitizedConfigIfNeeded(null, defaults);
    return defaults;
  }

  try {
    const parsed = JSON.parse(raw) as AssetAttributeConfigState;
    if (parsed.configVersion !== CONFIG_VERSION) {
      const defaults = cloneDefaults();
      persistSanitizedConfigIfNeeded(raw, defaults);
      return defaults;
    }
    const sanitized = sanitizeConfig(parsed);
    persistSanitizedConfigIfNeeded(raw, sanitized);
    return sanitized;
  } catch {
    const defaults = cloneDefaults();
    persistSanitizedConfigIfNeeded(raw, defaults);
    return defaults;
  }
}

export function saveAssetAttributeConfig(next: AssetAttributeConfigState) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    ...next,
    configVersion: CONFIG_VERSION,
    updatedAt: new Date().toISOString(),
  }));
  window.dispatchEvent(new CustomEvent('asset-attribute-config-updated'));
}

export function resetAssetAttributeConfig() {
  saveAssetAttributeConfig(cloneDefaults());
}

export function useAssetAttributeConfig() {
  const [config, setConfig] = useState<AssetAttributeConfigState>(cloneDefaults);

  useEffect(() => {
    const sync = () => setConfig(getStoredAssetAttributeConfig());
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('asset-attribute-config-updated', sync as EventListener);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('asset-attribute-config-updated', sync as EventListener);
    };
  }, []);

  const actions = useMemo(() => ({
    setConfig: (next: AssetAttributeConfigState) => {
      saveAssetAttributeConfig(next);
      setConfig(getStoredAssetAttributeConfig());
    },
    reset: () => {
      resetAssetAttributeConfig();
      setConfig(getStoredAssetAttributeConfig());
    },
  }), []);

  return {
    config,
    ...actions,
  };
}
