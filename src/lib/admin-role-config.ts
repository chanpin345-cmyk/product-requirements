export interface AdminRoleConfig {
  id: string;
  label: string;
  permissions: string[];
  permissionLabels: string[];
}

export interface AdminPermissionDefinition {
  id: string;
  label: string;
  category: string;
}

export const ADMIN_PERMISSION_CATEGORIES = [
  { id: 'user', label: '用户与准入' },
  { id: 'asset', label: '资产与审核' },
  { id: 'compliance', label: '合规与风控' },
  { id: 'platform', label: '平台运营' },
];

export const ADMIN_PERMISSION_DEFINITIONS: AdminPermissionDefinition[] = [
  { id: 'all', label: '全部权限', category: 'platform' },
  { id: 'user_view', label: '查看用户', category: 'user' },
  { id: 'user_manage', label: '用户管理', category: 'user' },
  { id: 'kyc_review', label: 'KYC/KYB 初审', category: 'user' },
  { id: 'kyc_approve', label: 'KYC/KYB 审批', category: 'user' },
  { id: 'issuer_review', label: '发行方准入审核', category: 'user' },
  { id: 'intermediary_review', label: '中介机构准入审核', category: 'user' },
  { id: 'whitelist_view', label: '白名单查看', category: 'user' },
  { id: 'whitelist_manage', label: '白名单管理', category: 'user' },
  { id: 'asset_review', label: '资产上线审核', category: 'asset' },
  { id: 'tokenization_review', label: '代币化申请审核', category: 'asset' },
  { id: 'listing_review', label: '上线申请审核', category: 'asset' },
  { id: 'asset_attributes_manage', label: '资产属性配置', category: 'asset' },
  { id: 'compliance_view', label: '合规资料查看', category: 'compliance' },
  { id: 'compliance_manage', label: '合规策略管理', category: 'compliance' },
  { id: 'risk_view', label: '风险信息查看', category: 'compliance' },
  { id: 'risk_manage', label: '风险管理', category: 'compliance' },
  { id: 'risk_rules_manage', label: '风控规则配置', category: 'compliance' },
  { id: 'report_generate', label: '报告导出', category: 'compliance' },
  { id: 'approval_flow', label: '审批流配置', category: 'compliance' },
  { id: 'admin_account_manage', label: '管理员账户管理', category: 'platform' },
  { id: 'role_permission_manage', label: '角色权限配置', category: 'platform' },
  { id: 'audit_log_view', label: '审计日志查看', category: 'platform' },
  { id: 'platform_settings', label: '平台设置', category: 'platform' },
  { id: 'data_dashboard', label: '数据看板', category: 'platform' },
];

export const ADMIN_ROLE_CONFIGS: AdminRoleConfig[] = [
  {
    id: 'ops_specialist',
    label: '运营专员',
    permissions: ['kyc_review', 'whitelist_view'],
    permissionLabels: ['合格投资者初审', '白名单查看'],
  },
  {
    id: 'ops_manager',
    label: '运营经理',
    permissions: ['kyc_review', 'kyc_approve', 'whitelist_manage', 'asset_review'],
    permissionLabels: ['合格投资者审核', '白名单管理', '资产初审'],
  },
  {
    id: 'compliance_specialist',
    label: '合规专员',
    permissions: ['kyc_review', 'compliance_view', 'risk_view'],
    permissionLabels: ['合格投资者初审', '合规资料查看', '风险信息查看'],
  },
  {
    id: 'compliance_manager',
    label: '合规经理',
    permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate'],
    permissionLabels: ['合格投资者审核', '合规策略管理', '风险管理', '报告导出'],
  },
  {
    id: 'cco',
    label: '首席合规官',
    permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate', 'approval_flow'],
    permissionLabels: ['合格投资者审核', '合规策略管理', '风险管理', '报告导出', '审批流配置'],
  },
  {
    id: 'ceo',
    label: 'CEO',
    permissions: ['all'],
    permissionLabels: ['全部权限'],
  },
];

const ADMIN_EMAIL_ROLE_MAP: Record<string, string> = {
  'superadmin@rwa.com': 'ceo',
  'admin@rwa-platform.com': 'ops_manager',
  'compliance@rwa.com': 'compliance_manager',
};

export function getAdminRoleConfig(roleId: string | null | undefined) {
  if (!roleId) return null;
  return ADMIN_ROLE_CONFIGS.find((item) => item.id === roleId) || null;
}

export function getAdminRoleLabel(roleId: string | null | undefined) {
  return getAdminRoleConfig(roleId)?.label || roleId || '管理员';
}

export function getAdminRoleIdByEmail(email: string | null | undefined) {
  if (!email) return null;
  return ADMIN_EMAIL_ROLE_MAP[email.trim().toLowerCase()] || null;
}
