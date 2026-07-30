'use client';

// 中介机构类型
export type IntermediaryType = 
  | 'licensed_entity'      // 持牌券商（虚拟资产服务商）
  | 'law_firm'            // 律所
  | 'accounting_firm'      // 会计审计机构
  | 'security_audit_firm'  // 安全审计机构
  | 'fund_secretary'       // 基金秘书
  | 'rating_agency'        // 评级机构
  | 'valuation_agency'     // 评估机构
  | 'contract_tech_firm';  // 合约技术服务机构

// 中介机构状态
export type IntermediaryStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

// 中介机构接口
export interface Intermediary {
  id: string;
  name: string;                    // 机构名称
  type: IntermediaryType;          // 机构类型
  licenseNumber?: string;           // 牌照号码（如有）
  licenseExpiry?: string;          // 牌照到期日（如有）
  contactPerson: string;           // 联系人
  contactEmail: string;            // 联系邮箱
  loginEmails?: string[];          // 可用于登录/演示的邮箱别名
  contactPhone?: string;           // 联系电话
  address: string;                 // 注册地址
  jurisdiction?: string;           // 企业属地（国家/地区）
  description?: string;            // 机构简介
  documents: IntermediaryDocument[]; // 资质材料
  status: IntermediaryStatus;
  registeredAt: string;
  updatedAt: string;
  registeredBy?: string;           // 注册人ID
  rejectionReason?: string;         // 拒绝原因
}

// 资质材料
export interface IntermediaryDocument {
  id: string;
  type: DocumentType;
  name: string;
  fileName?: string;
  fileSize?: string;
  uploadDate?: string;
  status: 'pending' | 'uploaded' | 'approved' | 'rejected';
}

// 文档类型
export type DocumentType = 
  | 'business_license'      // 营业执照
  | 'regulatory_license'     // 监管牌照
  | 'professional_license'   // 专业资质证书
  | 'compliance_certificate' // 合规证书
  | 'audit_report'          // 审计报告
  | 'other';                 // 其他材料

// 中介机构类型配置
export const INTERMEDIARY_TYPE_CONFIG: Record<IntermediaryType, {
  label: string;
  desc: string;
  icon: string;
  requiredDocuments: DocumentType[];
}> = {
  licensed_entity: {
    label: '持牌券商',
    desc: '负责代币化、募资钱包、白名单、投资者沟通与运营管理的持牌券商',
    icon: '🏛️',
    requiredDocuments: ['business_license', 'regulatory_license', 'compliance_certificate'],
  },
  law_firm: {
    label: '律所',
    desc: '提供法律意见书和合规咨询的专业律所',
    icon: '⚖️',
    requiredDocuments: ['business_license', 'professional_license'],
  },
  accounting_firm: {
    label: '会计师事务所',
    desc: '提供审计报告和财务鉴证的专业机构',
    icon: '📊',
    requiredDocuments: ['business_license', 'professional_license', 'audit_report'],
  },
  security_audit_firm: {
    label: '技术审计机构',
    desc: '提供智能合约和系统安全审计的技术机构',
    icon: '🔒',
    requiredDocuments: ['business_license', 'professional_license'],
  },
  fund_secretary: {
    label: '基金秘书',
    desc: '负责法定申报、基金治理、档案管理和 NAV / 年化收益维护的基金秘书机构',
    icon: '🗂️',
    requiredDocuments: ['business_license', 'professional_license', 'compliance_certificate'],
  },
  rating_agency: {
    label: '评级机构',
    desc: '负责资产信用评级、风险等级评估与持续评级跟踪',
    icon: '⭐',
    requiredDocuments: ['business_license', 'professional_license', 'compliance_certificate'],
  },
  valuation_agency: {
    label: '评估机构',
    desc: '负责底层资产估值、估值方法说明和估值更新报告',
    icon: '📈',
    requiredDocuments: ['business_license', 'professional_license', 'audit_report'],
  },
  contract_tech_firm: {
    label: '合约技术服务机构',
    desc: '负责智能合约开发、部署、维护和技术方案设计的技术服务机构',
    icon: '🔧',
    requiredDocuments: ['business_license', 'professional_license', 'compliance_certificate'],
  },
};

export const ASSIGNABLE_INTERMEDIARY_TYPES = [
  'licensed_entity',
  'law_firm',
  'accounting_firm',
  'security_audit_firm',
  'fund_secretary',
  'contract_tech_firm',
] as const;

export type AssignableIntermediaryType = (typeof ASSIGNABLE_INTERMEDIARY_TYPES)[number];

export function isAssignableIntermediaryType(type: IntermediaryType): type is AssignableIntermediaryType {
  return (ASSIGNABLE_INTERMEDIARY_TYPES as readonly string[]).includes(type);
}

// 文档类型配置
export const DOCUMENT_TYPE_CONFIG: Record<DocumentType, {
  label: string;
  placeholder: string;
}> = {
  business_license: {
    label: '营业执照',
    placeholder: '上传营业执照扫描件',
  },
  regulatory_license: {
    label: '监管牌照',
    placeholder: '上传相关监管牌照',
  },
  professional_license: {
    label: '专业资质证书',
    placeholder: '上传专业资质证书',
  },
  compliance_certificate: {
    label: '合规证书',
    placeholder: '上传合规证书',
  },
  audit_report: {
    label: '审计报告',
    placeholder: '上传最新审计报告',
  },
  other: {
    label: '其他材料',
    placeholder: '上传其他补充材料',
  },
};

// Storage key
const INTERMEDIARIES_STORAGE_KEY = 'rwa_platform_intermediaries';

function mergeIntermediariesWithSeed(storedIntermediaries: Intermediary[]): Intermediary[] {
  const merged = new Map<string, Intermediary>();
  getMockIntermediaries().forEach((intermediary) => {
    merged.set(intermediary.contactEmail.trim().toLowerCase(), intermediary);
  });
  storedIntermediaries.forEach((intermediary) => {
    merged.set(intermediary.contactEmail.trim().toLowerCase(), intermediary);
  });
  return Array.from(merged.values());
}

// 获取本地存储中的中介机构
export function getStoredIntermediaries(): Intermediary[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(INTERMEDIARIES_STORAGE_KEY);
  if (stored) {
    try {
      return mergeIntermediariesWithSeed(JSON.parse(stored) as Intermediary[]);
    } catch {
      return getMockIntermediaries();
    }
  }
  return getMockIntermediaries();
}

// 保存中介机构到本地存储
export function saveStoredIntermediaries(intermediaries: Intermediary[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(INTERMEDIARIES_STORAGE_KEY, JSON.stringify(intermediaries));
}

// 创建新的中介机构注册
export function registerIntermediary(
  data: Omit<Intermediary, 'id' | 'status' | 'registeredAt' | 'updatedAt'>
): Intermediary {
  const intermediaries = getStoredIntermediaries();
  const newIntermediary: Intermediary = {
    ...data,
    id: 'intermediary_' + Date.now(),
    status: 'pending',
    registeredAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  intermediaries.push(newIntermediary);
  saveStoredIntermediaries(intermediaries);
  return newIntermediary;
}

export function getIntermediaryByEmail(email: string): Intermediary | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  return (
    getStoredIntermediaries().find((item) => {
      if (item.contactEmail.trim().toLowerCase() === normalized) return true;
      return (item.loginEmails || []).some((alias) => alias.trim().toLowerCase() === normalized);
    }) ||
    null
  );
}

export function upsertIntermediaryEnterpriseDocument(input: {
  email: string;
  fileName: string;
  domestic: boolean;
  profile: {
    companyName: string;
    address: string;
    contactPerson: string;
    contactPhone: string;
    contactEmail?: string;
    jurisdiction?: string;
  };
  authorizationLetterFileName?: string;
  authorizedSignerIdFrontFileName?: string;
  authorizedSignerIdBackFileName?: string;
  vaspLicenseFileName?: string;
  otherLicenseFileName?: string;
  lawyerCredentialFileName?: string;
  cpaCredentialFileName?: string;
}) {
  const normalized = input.email.trim().toLowerCase();
  if (!normalized) return false;
  const intermediaries = getStoredIntermediaries();
  const index = intermediaries.findIndex((item) => item.contactEmail.trim().toLowerCase() === normalized);
  if (index < 0) return false;

  const nextDoc: IntermediaryDocument = {
    id: `doc_enterprise_${Date.now()}`,
    type: 'business_license',
    name: input.domestic ? '营业执照' : 'CR / 注册证书',
    fileName: input.fileName,
    fileSize: '2.1 MB',
    uploadDate: new Date().toISOString(),
    status: 'uploaded',
  };

  const authorizationLetterDoc = input.authorizationLetterFileName
    ? {
        id: `doc_authorization_${Date.now()}`,
        type: 'other' as const,
        name: '公司授权书',
        fileName: input.authorizationLetterFileName,
        fileSize: '1.2 MB',
        uploadDate: new Date().toISOString(),
        status: 'uploaded' as const,
      }
    : null;

  const authorizedSignerIdFrontDoc = input.authorizedSignerIdFrontFileName
    ? {
        id: `doc_signer_id_front_${Date.now()}`,
        type: 'other' as const,
        name: '被授权人身份证正面照',
        fileName: input.authorizedSignerIdFrontFileName,
        fileSize: '0.8 MB',
        uploadDate: new Date().toISOString(),
        status: 'uploaded' as const,
      }
    : null;

  const authorizedSignerIdBackDoc = input.authorizedSignerIdBackFileName
    ? {
        id: `doc_signer_id_back_${Date.now()}`,
        type: 'other' as const,
        name: '被授权人身份证反面照',
        fileName: input.authorizedSignerIdBackFileName,
        fileSize: '0.8 MB',
        uploadDate: new Date().toISOString(),
        status: 'uploaded' as const,
      }
    : null;

  const vaspLicenseDoc = input.vaspLicenseFileName
    ? {
        id: `doc_vasp_license_${Date.now()}`,
        type: 'regulatory_license' as const,
        name: 'VASP 虚拟资产服务商牌照',
        fileName: input.vaspLicenseFileName,
        fileSize: '1.5 MB',
        uploadDate: new Date().toISOString(),
        status: 'uploaded' as const,
      }
    : null;

  const otherLicenseDoc = input.otherLicenseFileName
    ? {
        id: `doc_other_license_${Date.now()}`,
        type: 'other' as const,
        name: '其他牌照',
        fileName: input.otherLicenseFileName,
        fileSize: '1.5 MB',
        uploadDate: new Date().toISOString(),
        status: 'uploaded' as const,
      }
    : null;

  const lawyerCredentialDoc = input.lawyerCredentialFileName
    ? {
        id: `doc_lawyer_credential_${Date.now()}`,
        type: 'professional_license' as const,
        name: '经办律师执业证件',
        fileName: input.lawyerCredentialFileName,
        fileSize: '1.0 MB',
        uploadDate: new Date().toISOString(),
        status: 'uploaded' as const,
      }
    : null;

  const cpaCredentialDoc = input.cpaCredentialFileName
    ? {
        id: `doc_cpa_credential_${Date.now()}`,
        type: 'professional_license' as const,
        name: '注册会计师执业证书',
        fileName: input.cpaCredentialFileName,
        fileSize: '1.0 MB',
        uploadDate: new Date().toISOString(),
        status: 'uploaded' as const,
      }
    : null;

  const withoutExisting = intermediaries[index].documents.filter(
    (doc) =>
      doc.type !== 'business_license' &&
      doc.name !== '公司授权书' &&
      doc.name !== '被授权人身份证' &&
      doc.name !== '被授权人身份证正面照' &&
      doc.name !== '被授权人身份证反面照' &&
      doc.name !== 'VASP 虚拟资产服务商牌照' &&
      doc.name !== '其他牌照' &&
      doc.name !== '经办律师执业证件' &&
      doc.name !== '注册会计师执业证书'
  );
  intermediaries[index] = {
    ...intermediaries[index],
    name: input.profile.companyName,
    contactPerson: input.profile.contactPerson,
    contactPhone: input.profile.contactPhone,
    contactEmail: input.profile.contactEmail || intermediaries[index].contactEmail,
    address: input.profile.address,
    jurisdiction: input.profile.jurisdiction || intermediaries[index].jurisdiction,
    documents: [
      nextDoc,
      ...(authorizationLetterDoc ? [authorizationLetterDoc] : []),
      ...(authorizedSignerIdFrontDoc ? [authorizedSignerIdFrontDoc] : []),
      ...(authorizedSignerIdBackDoc ? [authorizedSignerIdBackDoc] : []),
      ...(vaspLicenseDoc ? [vaspLicenseDoc] : []),
      ...(otherLicenseDoc ? [otherLicenseDoc] : []),
      ...(lawyerCredentialDoc ? [lawyerCredentialDoc] : []),
      ...(cpaCredentialDoc ? [cpaCredentialDoc] : []),
      ...withoutExisting,
    ],
    status: 'pending',
    rejectionReason: undefined,
    updatedAt: new Date().toISOString(),
  };

  saveStoredIntermediaries(intermediaries);
  return true;
}

// 更新中介机构状态
export function updateIntermediaryStatus(
  id: string,
  status: IntermediaryStatus,
  rejectionReason?: string
): boolean {
  const intermediaries = getStoredIntermediaries();
  const index = intermediaries.findIndex(i => i.id === id);
  if (index < 0) return false;
  
  intermediaries[index] = {
    ...intermediaries[index],
    status,
    rejectionReason,
    updatedAt: new Date().toISOString(),
  };
  saveStoredIntermediaries(intermediaries);
  return true;
}

// 获取特定类型的中介机构（已认证）
export function getApprovedIntermediariesByType(type: IntermediaryType): Intermediary[] {
  const intermediaries = getStoredIntermediaries();
  return intermediaries.filter(i => i.type === type && i.status === 'approved');
}

// 获取所有已认证的中介机构
export function getAllApprovedIntermediaries(): Intermediary[] {
  const intermediaries = getStoredIntermediaries();
  return intermediaries.filter(i => i.status === 'approved');
}

// 模拟数据
function getMockIntermediaries(): Intermediary[] {
  return [
    {
      id: 'intermediary_1',
      name: '香港虚拟资产服务有限公司',
      type: 'licensed_entity',
      licenseNumber: 'VASP-2024-001',
      licenseExpiry: '2027-12-31',
      contactPerson: '张明',
      contactEmail: 'contact@hkvasp.com',
      loginEmails: ['contact@hkvasp.com', 'ops@hkvasp.com'],
      contactPhone: '+852 1234 5678',
      address: '香港中环皇后大道中99号中环中心',
      description: '香港持牌虚拟资产服务提供商，提供代币化资产管理服务',
      documents: [
        { id: 'doc_1', type: 'business_license', name: '公司注册证书', fileName: 'business_license.pdf', fileSize: '2.5 MB', uploadDate: '2024-01-15', status: 'approved' },
        { id: 'doc_2', type: 'regulatory_license', name: 'VASP牌照', fileName: 'vasp_license.pdf', fileSize: '1.8 MB', uploadDate: '2024-01-15', status: 'approved' },
        { id: 'doc_3', type: 'compliance_certificate', name: '合规证书', fileName: 'compliance_cert.pdf', fileSize: '1.2 MB', uploadDate: '2024-01-15', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-01-10T08:00:00Z',
      updatedAt: '2024-01-20T10:30:00Z',
    },
    {
      id: 'intermediary_2',
      name: '新加坡虚拟资产管理有限公司',
      type: 'licensed_entity',
      licenseNumber: 'MAS-LCMS-2024-088',
      licenseExpiry: '2026-06-30',
      contactPerson: '李华',
      contactEmail: 'info@sgvaml.com',
      loginEmails: ['info@sgvaml.com'],
      contactPhone: '+65 8765 4321',
      address: '新加坡莱佛士码头1号',
      description: '新加坡金融管理局持牌机构，专注于合规数字资产服务',
      documents: [
        { id: 'doc_4', type: 'business_license', name: 'ACRA注册证明', fileName: 'acra_certificate.pdf', fileSize: '2.1 MB', uploadDate: '2024-02-20', status: 'approved' },
        { id: 'doc_5', type: 'regulatory_license', name: 'MAS牌照', fileName: 'mas_license.pdf', fileSize: '1.5 MB', uploadDate: '2024-02-20', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-02-15T09:00:00Z',
      updatedAt: '2024-02-25T14:00:00Z',
    },
    {
      id: 'intermediary_3',
      name: '环球律师事务所',
      type: 'law_firm',
      contactPerson: '王律师',
      contactEmail: 'partner@globallaw.com',
      loginEmails: ['partner@globallaw.com'],
      contactPhone: '+852 2345 6789',
      address: '香港中环夏悫道12号美国银行中心',
      description: '专注于金融科技和区块链领域的国际律所',
      documents: [
        { id: 'doc_6', type: 'business_license', name: '律所登记证明', fileName: 'law_firm_reg.pdf', fileSize: '1.8 MB', uploadDate: '2024-03-01', status: 'approved' },
        { id: 'doc_7', type: 'professional_license', name: '律师执照', fileName: 'bar_certificate.pdf', fileSize: '1.0 MB', uploadDate: '2024-03-01', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-02-28T10:00:00Z',
      updatedAt: '2024-03-05T16:00:00Z',
    },
    {
      id: 'intermediary_4',
      name: '毕马威会计事务所',
      type: 'accounting_firm',
      contactPerson: '陈总监',
      contactEmail: 'audit@kpmg.com',
      loginEmails: ['audit@kpmg.com'],
      contactPhone: '+852 2522 2111',
      address: '香港中环遮打道10号太子大厦',
      description: '国际四大会计师事务所之一，提供专业审计服务',
      documents: [
        { id: 'doc_8', type: 'business_license', name: '公司注册证明', fileName: 'kpmg_reg.pdf', fileSize: '2.0 MB', uploadDate: '2024-01-05', status: 'approved' },
        { id: 'doc_9', type: 'professional_license', name: '执业证书', fileName: 'cpa_license.pdf', fileSize: '1.5 MB', uploadDate: '2024-01-05', status: 'approved' },
        { id: 'doc_10', type: 'audit_report', name: '最新审计报告', fileName: 'audit_report_2023.pdf', fileSize: '5.2 MB', uploadDate: '2024-01-05', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-01-01T08:00:00Z',
      updatedAt: '2024-01-10T12:00:00Z',
    },
    {
      id: 'intermediary_5',
      name: '安全链审计公司',
      type: 'security_audit_firm',
      contactPerson: '刘工程师',
      contactEmail: 'security@securechain.io',
      loginEmails: ['security@securechain.io'],
      contactPhone: '+1 415 555 0123',
      address: '香港科学园',
      description: '专注于智能合约和区块链安全的专业审计机构',
      documents: [
        { id: 'doc_11', type: 'business_license', name: '公司注册证书', fileName: 'securechain_reg.pdf', fileSize: '1.6 MB', uploadDate: '2024-04-10', status: 'approved' },
        { id: 'doc_12', type: 'professional_license', name: '安全资质证书', fileName: 'security_cert.pdf', fileSize: '2.0 MB', uploadDate: '2024-04-10', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-04-05T09:00:00Z',
      updatedAt: '2024-04-15T11:00:00Z',
    },
    {
      id: 'intermediary_6',
      name: '维港基金秘书服务有限公司',
      type: 'fund_secretary',
      licenseNumber: 'FS-HK-2024-021',
      licenseExpiry: '2027-03-31',
      contactPerson: '周秘书',
      contactEmail: 'secretary@victoriafund.hk',
      loginEmails: ['secretary@victoriafund.hk'],
      contactPhone: '+852 2899 6618',
      address: '香港中环德辅道中88号',
      description: '提供香港基金秘书、董事会治理、法定申报与 NAV 维护服务',
      documents: [
        { id: 'doc_13', type: 'business_license', name: '公司注册证书', fileName: 'fund_secretary_reg.pdf', fileSize: '1.3 MB', uploadDate: '2024-04-18', status: 'approved' },
        { id: 'doc_14', type: 'professional_license', name: '基金秘书执业资质', fileName: 'fund_secretary_license.pdf', fileSize: '1.1 MB', uploadDate: '2024-04-18', status: 'approved' },
        { id: 'doc_15', type: 'compliance_certificate', name: 'SFC 合规协作说明', fileName: 'sfc_compliance_note.pdf', fileSize: '0.9 MB', uploadDate: '2024-04-18', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-04-16T09:00:00Z',
      updatedAt: '2024-04-22T11:00:00Z',
    },
    {
      id: 'intermediary_9',
      name: '星港数字资产证券有限公司',
      type: 'licensed_entity',
      licenseNumber: 'SFC-VASP-2025-036',
      licenseExpiry: '2028-05-31',
      contactPerson: '林运营',
      contactEmail: 'ops@starharbor-securities.hk',
      loginEmails: ['ops@starharbor-securities.hk'],
      contactPhone: '+852 3100 8899',
      address: '香港金钟道88号太古广场二座',
      description: '持牌证券与虚拟资产运营机构，支持 RWA 代币化、钱包报备和投资者运营。',
      documents: [
        { id: 'doc_20', type: 'business_license', name: '公司注册证书', fileName: 'starharbor_business_license.pdf', fileSize: '2.2 MB', uploadDate: '2025-01-12', status: 'approved' },
        { id: 'doc_21', type: 'regulatory_license', name: 'SFC 虚拟资产服务牌照', fileName: 'starharbor_vasp_license.pdf', fileSize: '1.9 MB', uploadDate: '2025-01-12', status: 'approved' },
        { id: 'doc_22', type: 'compliance_certificate', name: '托管与运营合规说明', fileName: 'starharbor_compliance_note.pdf', fileSize: '1.1 MB', uploadDate: '2025-01-12', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-01-08T09:00:00Z',
      updatedAt: '2025-01-18T15:30:00Z',
    },
    {
      id: 'intermediary_10',
      name: '天衡资本市场律师事务所',
      type: 'law_firm',
      licenseNumber: 'LAW-HK-2025-014',
      licenseExpiry: '2027-09-30',
      contactPerson: '何律师',
      contactEmail: 'legal@balancecm-law.hk',
      loginEmails: ['legal@balancecm-law.hk'],
      contactPhone: '+852 2801 6622',
      address: '香港中环花园道3号冠君大厦',
      description: '专注证券发行、跨境基金和代币化资产法律意见的香港律师事务所。',
      documents: [
        { id: 'doc_23', type: 'business_license', name: '律所登记证明', fileName: 'balancecm_law_registration.pdf', fileSize: '1.6 MB', uploadDate: '2025-02-01', status: 'approved' },
        { id: 'doc_24', type: 'professional_license', name: '律师执业资质', fileName: 'balancecm_bar_certificate.pdf', fileSize: '1.0 MB', uploadDate: '2025-02-01', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-01-28T10:15:00Z',
      updatedAt: '2025-02-05T13:40:00Z',
    },
    {
      id: 'intermediary_11',
      name: '狮城金融科技法律合伙',
      type: 'law_firm',
      licenseNumber: 'LAW-SG-2025-027',
      licenseExpiry: '2028-02-28',
      contactPerson: 'Tan Wei',
      contactEmail: 'fintech@lioncitylegal.sg',
      loginEmails: ['fintech@lioncitylegal.sg'],
      contactPhone: '+65 6908 2200',
      address: '6 Battery Road, Singapore',
      description: '新加坡金融科技与基金设立法律团队，覆盖 MAS 合规与投资者披露审阅。',
      documents: [
        { id: 'doc_25', type: 'business_license', name: '律所登记证明', fileName: 'lioncity_law_reg.pdf', fileSize: '1.5 MB', uploadDate: '2025-02-10', status: 'approved' },
        { id: 'doc_26', type: 'professional_license', name: '执业律师名册证明', fileName: 'lioncity_bar_record.pdf', fileSize: '0.9 MB', uploadDate: '2025-02-10', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-02-06T08:30:00Z',
      updatedAt: '2025-02-14T11:10:00Z',
    },
    {
      id: 'intermediary_12',
      name: '港信会计师事务所',
      type: 'accounting_firm',
      licenseNumber: 'CPA-HK-2025-052',
      licenseExpiry: '2027-12-31',
      contactPerson: '梁审计',
      contactEmail: 'audit@trustcpa.hk',
      loginEmails: ['audit@trustcpa.hk'],
      contactPhone: '+852 2528 9188',
      address: '香港湾仔港湾道26号华润大厦',
      description: '香港本地会计师事务所，提供 RWA 底层资产审计、估值复核和持续核验。',
      documents: [
        { id: 'doc_27', type: 'business_license', name: '公司注册证明', fileName: 'trustcpa_reg.pdf', fileSize: '1.7 MB', uploadDate: '2025-03-02', status: 'approved' },
        { id: 'doc_28', type: 'professional_license', name: 'CPA 执业证书', fileName: 'trustcpa_license.pdf', fileSize: '1.2 MB', uploadDate: '2025-03-02', status: 'approved' },
        { id: 'doc_29', type: 'audit_report', name: '审计质量控制报告', fileName: 'trustcpa_quality_report.pdf', fileSize: '3.5 MB', uploadDate: '2025-03-02', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-02-26T09:20:00Z',
      updatedAt: '2025-03-08T12:10:00Z',
    },
    {
      id: 'intermediary_13',
      name: '瑞衡估值复核有限公司',
      type: 'accounting_firm',
      licenseNumber: 'VAL-CPA-2025-031',
      licenseExpiry: '2027-11-30',
      contactPerson: '吴复核',
      contactEmail: 'valuation@rwa-verify.hk',
      loginEmails: ['valuation@rwa-verify.hk'],
      contactPhone: '+852 2866 7200',
      address: '香港九龙尖沙咀广东道30号',
      description: '专注底层资产估值复核、NAV 计算验证和财务资料一致性检查。',
      documents: [
        { id: 'doc_30', type: 'business_license', name: '公司注册证明', fileName: 'rwa_verify_reg.pdf', fileSize: '1.4 MB', uploadDate: '2025-03-12', status: 'approved' },
        { id: 'doc_31', type: 'professional_license', name: '估值复核资质', fileName: 'rwa_verify_license.pdf', fileSize: '1.1 MB', uploadDate: '2025-03-12', status: 'approved' },
        { id: 'doc_32', type: 'audit_report', name: '估值方法论样例报告', fileName: 'valuation_methodology_sample.pdf', fileSize: '2.8 MB', uploadDate: '2025-03-12', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-03-10T10:00:00Z',
      updatedAt: '2025-03-18T16:00:00Z',
    },
    {
      id: 'intermediary_14',
      name: '链盾智能合约审计实验室',
      type: 'security_audit_firm',
      licenseNumber: 'SEC-HK-2025-018',
      licenseExpiry: '2028-01-31',
      contactPerson: '周安全',
      contactEmail: 'audit@chainguard-lab.hk',
      loginEmails: ['audit@chainguard-lab.hk'],
      contactPhone: '+852 3900 7788',
      address: '香港数码港道100号',
      description: '提供智能合约审计、权限配置核验、漏洞复测和链上部署前检查。',
      documents: [
        { id: 'doc_33', type: 'business_license', name: '公司注册证书', fileName: 'chainguard_reg.pdf', fileSize: '1.5 MB', uploadDate: '2025-04-02', status: 'approved' },
        { id: 'doc_34', type: 'professional_license', name: '安全审计资质证书', fileName: 'chainguard_security_cert.pdf', fileSize: '1.8 MB', uploadDate: '2025-04-02', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-03-30T09:15:00Z',
      updatedAt: '2025-04-06T10:20:00Z',
    },
    {
      id: 'intermediary_15',
      name: '星云链上风控科技',
      type: 'security_audit_firm',
      licenseNumber: 'SEC-SG-2025-044',
      licenseExpiry: '2027-10-31',
      contactPerson: 'Ng Kai',
      contactEmail: 'risk@nebula-chainrisk.sg',
      loginEmails: ['risk@nebula-chainrisk.sg'],
      contactPhone: '+65 6812 3390',
      address: '1 Raffles Quay, Singapore',
      description: '覆盖链上风控、白名单合约检查、预言机接入与持续监控的技术审计机构。',
      documents: [
        { id: 'doc_35', type: 'business_license', name: 'ACRA 注册证明', fileName: 'nebula_acra.pdf', fileSize: '1.6 MB', uploadDate: '2025-04-12', status: 'approved' },
        { id: 'doc_36', type: 'professional_license', name: '链上风控技术资质', fileName: 'nebula_risk_cert.pdf', fileSize: '1.3 MB', uploadDate: '2025-04-12', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-04-09T08:45:00Z',
      updatedAt: '2025-04-16T14:25:00Z',
    },
    {
      id: 'intermediary_16',
      name: '卓信基金治理秘书有限公司',
      type: 'fund_secretary',
      licenseNumber: 'FS-HK-2025-033',
      licenseExpiry: '2028-04-30',
      contactPerson: '麦秘书',
      contactEmail: 'governance@trustfundsec.hk',
      loginEmails: ['governance@trustfundsec.hk'],
      contactPhone: '+852 3108 6655',
      address: '香港上环永乐街28号',
      description: '负责基金治理会议、董事会文件归档、投资者披露日历和法定申报节点维护。',
      documents: [
        { id: 'doc_37', type: 'business_license', name: '公司注册证书', fileName: 'trustfundsec_reg.pdf', fileSize: '1.2 MB', uploadDate: '2025-05-06', status: 'approved' },
        { id: 'doc_38', type: 'professional_license', name: '基金秘书资质', fileName: 'trustfundsec_license.pdf', fileSize: '1.0 MB', uploadDate: '2025-05-06', status: 'approved' },
        { id: 'doc_39', type: 'compliance_certificate', name: '法定申报服务说明', fileName: 'statutory_filing_note.pdf', fileSize: '0.8 MB', uploadDate: '2025-05-06', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-05-01T09:00:00Z',
      updatedAt: '2025-05-10T11:35:00Z',
    },
    {
      id: 'intermediary_17',
      name: '海岳 NAV 与申报服务',
      type: 'fund_secretary',
      licenseNumber: 'FS-SG-2025-019',
      licenseExpiry: '2027-08-31',
      contactPerson: '陈秘书',
      contactEmail: 'nav@oceanpeak-fundops.sg',
      loginEmails: ['nav@oceanpeak-fundops.sg'],
      contactPhone: '+65 6718 8006',
      address: '80 Robinson Road, Singapore',
      description: '提供 NAV 维护、收益披露口径、会议纪要归档与新加坡基金申报协作。',
      documents: [
        { id: 'doc_40', type: 'business_license', name: 'ACRA 注册证明', fileName: 'oceanpeak_acra.pdf', fileSize: '1.3 MB', uploadDate: '2025-05-18', status: 'approved' },
        { id: 'doc_41', type: 'professional_license', name: '基金运营服务资质', fileName: 'oceanpeak_ops_license.pdf', fileSize: '1.0 MB', uploadDate: '2025-05-18', status: 'approved' },
        { id: 'doc_42', type: 'compliance_certificate', name: 'NAV 披露控制说明', fileName: 'nav_disclosure_control.pdf', fileSize: '0.9 MB', uploadDate: '2025-05-18', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-05-15T10:10:00Z',
      updatedAt: '2025-05-22T15:40:00Z',
    },
    {
      id: 'intermediary_7',
      name: '中诚信国际评级有限公司',
      type: 'rating_agency',
      licenseNumber: 'RATE-2024-009',
      licenseExpiry: '2026-10-31',
      contactPerson: '赵评级',
      contactEmail: 'rating@ccxi.com',
      contactPhone: '+86 10 6642 8888',
      address: '北京市西城区金融大街甲9号',
      description: '提供信用评级、风险等级评估与存续期跟踪服务',
      documents: [
        { id: 'doc_16', type: 'business_license', name: '营业执照', fileName: 'rating_business_license.pdf', fileSize: '1.0 MB', uploadDate: '2024-05-10', status: 'approved' },
        { id: 'doc_17', type: 'professional_license', name: '评级业务资质', fileName: 'rating_license.pdf', fileSize: '1.4 MB', uploadDate: '2024-05-10', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-05-08T08:30:00Z',
      updatedAt: '2024-05-15T09:10:00Z',
    },
    {
      id: 'intermediary_8',
      name: '中联资产评估集团',
      type: 'valuation_agency',
      licenseNumber: 'VAL-2024-118',
      licenseExpiry: '2026-12-31',
      contactPerson: '何评估',
      contactEmail: 'valuation@zlassets.com',
      contactPhone: '+86 21 6228 7788',
      address: '上海市黄浦区延安东路222号',
      description: '提供底层资产估值、估值方法论和持续估值更新服务',
      documents: [
        { id: 'doc_18', type: 'business_license', name: '营业执照', fileName: 'valuation_business_license.pdf', fileSize: '1.0 MB', uploadDate: '2024-05-20', status: 'approved' },
        { id: 'doc_19', type: 'professional_license', name: '资产评估资质证书', fileName: 'valuation_license.pdf', fileSize: '1.5 MB', uploadDate: '2024-05-20', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2024-05-18T09:20:00Z',
      updatedAt: '2024-05-25T11:50:00Z',
    },
    {
      id: 'intermediary_18',
      name: '链合约技术服务有限公司',
      type: 'contract_tech_firm',
      licenseNumber: 'TECH-2025-007',
      licenseExpiry: '2027-08-31',
      contactPerson: '孙工',
      contactEmail: 'tech@chaincontract.io',
      loginEmails: ['tech@chaincontract.io'],
      contactPhone: '+86 755 8800 6688',
      address: '深圳市南山区科技园南区数字技术产业园A座12楼',
      description: '专注智能合约开发、部署、升级维护和技术方案设计的技术服务机构',
      documents: [
        { id: 'doc_25', type: 'business_license', name: '公司注册证书', fileName: 'chaincontract_business_license.pdf', fileSize: '1.8 MB', uploadDate: '2025-03-12', status: 'approved' },
        { id: 'doc_26', type: 'professional_license', name: '专业技术资质证书', fileName: 'chaincontract_tech_license.pdf', fileSize: '1.2 MB', uploadDate: '2025-03-12', status: 'approved' },
        { id: 'doc_27', type: 'compliance_certificate', name: '合规与安全规范证书', fileName: 'chaincontract_compliance.pdf', fileSize: '0.9 MB', uploadDate: '2025-03-12', status: 'approved' },
      ],
      status: 'approved',
      registeredAt: '2025-03-08T09:00:00Z',
      updatedAt: '2025-03-15T14:30:00Z',
    },
  ];
}
