export interface UserSubmittedMaterial {
  type: string;
  label: string;
  fileName: string;
  description?: string;
}

export const ISSUER_DEMO_MATERIALS: UserSubmittedMaterial[] = [
  { type: 'business_license', label: '企业营业执照', fileName: 'business_license_2024.pdf', description: '发行方提交的境内营业执照或境外注册证明。' },
  { type: 'cr_certificate', label: '商业登记证（CR）', fileName: 'cr_certificate_hk.pdf', description: '境外公司商业登记证书。' },
  { type: 'articles', label: '公司章程', fileName: 'articles_of_association.pdf', description: '公司章程文件。' },
  { type: 'director_id', label: '董事身份证明', fileName: 'director_id_card.pdf', description: '董事身份证件，用于企业授权人核验。' },
  { type: 'authorization', label: '授权委托书', fileName: 'authorization_letter.pdf', description: '授权被授权人办理平台业务的委托文件。' },
];

export const INTERMEDIARY_DEMO_MATERIALS: UserSubmittedMaterial[] = [
  { type: 'business_license', label: '机构营业执照', fileName: 'brokerage_business_license.pdf', description: '中介机构营业执照。' },
  { type: 'sfc_license', label: '证监会持牌证书', fileName: 'sfc_license_type_1_2.pdf', description: '证监会相关业务牌照。' },
  { type: 'compliance_manual', label: '合规手册', fileName: 'compliance_manual_2024.pdf', description: '机构内部合规手册。' },
  { type: 'director_id', label: '负责人身份证明', fileName: 'director_id_card.pdf', description: '机构负责人身份证件。' },
  { type: 'authorization', label: '授权委托书', fileName: 'authorization_letter.pdf', description: '授权代表办理平台业务的委托文件。' },
];

export type InvestorMaterialSegment = 'retail' | 'accredited' | 'institutional';

const INVESTOR_BASE_MATERIALS: UserSubmittedMaterial[] = [
  { type: 'id_card', label: '身份证件', fileName: 'id_card_front_back.jpg', description: '身份证正反面照片，用于身份认证。' },
  { type: 'face_verification', label: '人脸识别', fileName: 'face_verification.jpg', description: '人脸识别验证记录，用于活体检测。' },
  { type: 'address_proof', label: '地址证明', fileName: 'address_proof.pdf', description: '3 个月内的水电煤气账单或银行账单，用于地址验证。' },
];

const INVESTOR_ACCREDITED_EXTRA_MATERIALS: UserSubmittedMaterial[] = [
  { type: 'asset_proof', label: '资产证明', fileName: 'asset_proof.pdf', description: '银行资产证明或投资账户余额证明。' },
  { type: 'income_proof', label: '收入证明', fileName: 'income_proof.pdf', description: '工资单、税单或会计师出具的收入证明。' },
];

const INVESTOR_INSTITUTIONAL_MATERIALS: UserSubmittedMaterial[] = [
  { type: 'company_registration_cert', label: '公司注册证书', fileName: 'company_registration_cert.pdf', description: '公司注册证书或营业执照副本。' },
  { type: 'articles', label: '公司章程', fileName: 'articles_of_association.pdf', description: '公司章程文件。' },
  { type: 'shareholding_chart', label: '持股结构图', fileName: 'shareholding_chart.pdf', description: '持股结构图，需标注 25% 以上股东信息。' },
  { type: 'director_ubo_id', label: '董事及UBO身份认证', fileName: 'director_ubo_id.pdf', description: '董事及最终受益人（UBO）身份证件及人脸验证记录。' },
];

export function getInvestorMaterials(segment: InvestorMaterialSegment): UserSubmittedMaterial[] {
  if (segment === 'institutional') return INVESTOR_INSTITUTIONAL_MATERIALS;
  if (segment === 'accredited') return [...INVESTOR_BASE_MATERIALS, ...INVESTOR_ACCREDITED_EXTRA_MATERIALS];
  return INVESTOR_BASE_MATERIALS;
}
