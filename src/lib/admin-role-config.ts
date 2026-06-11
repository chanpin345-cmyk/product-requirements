export interface AdminRoleConfig {
  id: string;
  label: string;
  permissions: string[];
  permissionLabels: string[];
}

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
