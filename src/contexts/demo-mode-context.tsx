'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

// ===== 钱包类型 =====
export type WalletChain = 'ethereum' | 'polygon' | 'bsc' | 'arbitrum';

export interface DemoWallet {
  address: string;
  chain: WalletChain;
  balance: string;
  connected: boolean;
}

// ===== 演示角色 =====
export type DemoRole =
  | 'investor_retail'
  | 'investor_accredited'
  | 'investor_institutional'
  | 'issuer_project'
  | 'issuer_intermediary'        // 兼容旧角色，等同 intermediary_licensed
  | 'intermediary_law'           // 律师事务所
  | 'intermediary_accounting'    // 会计师事务所
  | 'intermediary_security'      // 技术审计机构
  | 'intermediary_secretary'     // 基金秘书
  | 'intermediary_licensed'      // 持牌券商（接管 RWA 运营）
  | 'intermediary_contract_tech'
  | 'scf_huiyin'                 // 金融机构供应链金融后台（仓单凭证数字化 · 演示直进）
  | 'custody_system'             // RWA 代币托管钱包系统（V8.0 · 演示直进）
  | 'wallet_console'             // Starrysea 钱包后台（V9.23 · 演示直进）
  | 'wms_warehouse'              // 金融机构无锡仓仓库管理系统 WMS（V9.29 · 锁仓/解锁仓凭证 · 演示直进）
  | 'admin';

// ===== 中介机构身份判定 =====
export type IntermediaryType = 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'licensed_entity' | 'contract_tech_firm';

export function getIntermediaryType(role: DemoRole | null): IntermediaryType | null {
  switch (role) {
    case 'intermediary_law': return 'law_firm';
    case 'intermediary_accounting': return 'accounting_firm';
    case 'intermediary_security': return 'security_audit_firm';
    case 'intermediary_secretary': return 'fund_secretary';
    case 'intermediary_licensed':
    case 'issuer_intermediary': return 'licensed_entity';
    case 'intermediary_contract_tech': return 'contract_tech_firm';
    default: return null;
  }
}

export function isAnyIntermediary(role: DemoRole | null): boolean {
  return getIntermediaryType(role) !== null;
}

export function isLicensedIntermediary(role: DemoRole | null): boolean {
  return getIntermediaryType(role) === 'licensed_entity';
}

export function isFundSecretary(role: DemoRole | null): boolean {
  return getIntermediaryType(role) === 'fund_secretary';
}

export function isContractTechFirm(role: DemoRole | null): boolean {
  return getIntermediaryType(role) === 'contract_tech_firm';
}

export interface DemoRoleConfig {
  key: DemoRole;
  label: string;
  description: string;
  icon: string;
  color: string;
  bgClass: string;
  hidden?: boolean;
}

export const DEMO_ROLE_CONFIGS: DemoRoleConfig[] = [
  {
    key: 'investor_retail',
    label: '普通投资者',
    description: '未进行KYC/资产认证，可浏览产品，认购需升级为合格投资者',
    icon: '👤',
    color: 'text-emerald-600',
    bgClass: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100',
  },
  {
    key: 'investor_accredited',
    label: '合格投资者',
    description: '已通过财务资质认证，解锁高收益产品',
    icon: '🏆',
    color: 'text-amber-600',
    bgClass: 'bg-amber-50 border-amber-200 hover:bg-amber-100',
  },
  {
    key: 'investor_institutional',
    label: '机构投资者',
    description: '已完成KYB企业认证，享受机构级限额',
    icon: '🏢',
    color: 'text-blue-600',
    bgClass: 'bg-blue-50 border-blue-200 hover:bg-blue-100',
  },
  {
    key: 'issuer_project',
    label: 'RWA项目方',
    description: '已通过KYB审核，可发行和管理RWA资产',
    icon: '🏭',
    color: 'text-indigo-600',
    bgClass: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
  },
  {
    key: 'issuer_intermediary',
    label: '持牌券商（兼容旧角色）',
    description: '旧演示角色兼容项，加载时自动映射为持牌券商',
    icon: '🛡️',
    color: 'text-purple-600',
    bgClass: 'bg-purple-50 border-purple-200 hover:bg-purple-100',
    hidden: true,
  },
  {
    key: 'intermediary_law',
    label: '律师事务所',
    description: '法律意见书 / 合规咨询',
    icon: '⚖️',
    color: 'text-blue-600',
    bgClass: 'bg-blue-50 border-blue-200 hover:bg-blue-100',
  },
  {
    key: 'intermediary_accounting',
    label: '会计师事务所',
    description: '审计报告 / 财务鉴证',
    icon: '📊',
    color: 'text-amber-600',
    bgClass: 'bg-amber-50 border-amber-200 hover:bg-amber-100',
  },
  {
    key: 'intermediary_security',
    label: '技术审计机构',
    description: '智能合约 / 系统安全审计',
    icon: '🔒',
    color: 'text-violet-600',
    bgClass: 'bg-violet-50 border-violet-200 hover:bg-violet-100',
  },
  {
    key: 'intermediary_secretary',
    label: '基金秘书',
    description: '法定申报 / 公司治理 / NAV与收益维护',
    icon: '🗂️',
    color: 'text-cyan-700',
    bgClass: 'bg-cyan-50 border-cyan-200 hover:bg-cyan-100',
  },
  {
    key: 'intermediary_licensed',
    label: '持牌券商',
    description: '募资钱包 · 白名单 / 投资者 / 沟通',
    icon: '🏛️',
    color: 'text-emerald-600',
    bgClass: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100',
  },
  {
    key: 'intermediary_contract_tech',
    label: '合约技术服务机构',
    description: '智能合约开发 / 部署 / 技术方案',
    icon: '🔧',
    color: 'text-orange-600',
    bgClass: 'bg-orange-50 border-orange-200 hover:bg-orange-100',
  },
  {
    key: 'scf_huiyin',
    label: '金融机构供应链金融后台',
    description: '仓单凭证数字化 · 质押池配置与金融机构资产视图',
    icon: '🏦',
    color: 'text-teal-700',
    bgClass: 'bg-teal-50 border-teal-200 hover:bg-teal-100',
  },
  {
    key: 'custody_system',
    label: 'RWA 代币托管钱包系统',
    description: '仓单凭证数字化 · 三类托管地址管理与数字凭证流水',
    icon: '🔐',
    color: 'text-indigo-600',
    bgClass: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
  },
  {
    key: 'wallet_console',
    label: 'Starrysea 钱包后台',
    description: '独立钱包后台 · 纯钱包模块（资产/转账/收款/记录/联系人）',
    icon: '👛',
    color: 'text-sky-700',
    bgClass: 'bg-sky-50 border-sky-200 hover:bg-sky-100',
  },
  {
    key: 'wms_warehouse',
    label: '金融机构无锡仓 · 保税仓管理系统',
    description: '仓单凭证数字化 · 锁仓凭证与解锁仓凭证上传（WMS）',
    icon: '🏭',
    color: 'text-amber-700',
    bgClass: 'bg-amber-50 border-amber-200 hover:bg-amber-100',
  },
  {
    key: 'admin',
    label: '平台管理员',
    description: '管理后台，审核KYC/KYB和资产发行',
    icon: '⚙️',
    color: 'text-red-600',
    bgClass: 'bg-red-50 border-red-200 hover:bg-red-100',
  },
];

// ===== 模拟钱包数据 =====
const DEMO_WALLETS: Record<DemoRole, DemoWallet> = {
  investor_retail: { address: '0x71C7...976F', chain: 'ethereum', balance: '5.230 ETH', connected: false },
  investor_accredited: { address: '0x8626...1199', chain: 'ethereum', balance: '42.780 ETH', connected: false },
  investor_institutional: { address: '0x3A5b...8C4D', chain: 'ethereum', balance: '1,250.000 ETH', connected: false },
  issuer_project: { address: '0xB9E4...2F1A', chain: 'ethereum', balance: '890.500 ETH', connected: false },
  issuer_intermediary: { address: '0xD7F2...5E3B', chain: 'ethereum', balance: '156.800 ETH', connected: false },
  intermediary_law: { address: '0xA1B2...3C4D', chain: 'ethereum', balance: '12.500 ETH', connected: false },
  intermediary_accounting: { address: '0xA2B3...4C5D', chain: 'ethereum', balance: '18.300 ETH', connected: false },
  intermediary_security: { address: '0xA3B4...5C6D', chain: 'ethereum', balance: '24.700 ETH', connected: false },
  intermediary_secretary: { address: '0xA5B6...7C8D', chain: 'ethereum', balance: '32.400 ETH', connected: false },
  intermediary_licensed: { address: '0xA4B5...6C7D', chain: 'ethereum', balance: '156.800 ETH', connected: false },
  intermediary_contract_tech: { address: '0xA6B7...8C9E', chain: 'ethereum', balance: '28.900 ETH', connected: false },
  scf_huiyin: { address: '0x9Hui...Yin1', chain: 'ethereum', balance: '0.000 ETH', connected: false },
  custody_system: { address: '0x9B4d...C5e7', chain: 'ethereum', balance: '0.000 ETH', connected: false },
  wallet_console: { address: '0x5F2a...E9c1', chain: 'ethereum', balance: '0.000 ETH', connected: false },
  wms_warehouse: { address: '0x9Wms...Wh1', chain: 'ethereum', balance: '0.000 ETH', connected: false },
  admin: { address: '0x0000...0000', chain: 'ethereum', balance: '0.000 ETH', connected: false },
};

// ===== 上下文类型 =====
interface DemoModeContextType {
  // 角色切换
  currentRole: DemoRole | null;
  roleConfig: DemoRoleConfig | null;
  switchRole: (role: DemoRole) => void;
  clearRole: () => void;

  // 钱包模拟
  wallet: DemoWallet | null;
  isWalletConnected: boolean;
  connectWallet: () => void;
  disconnectWallet: () => void;

  // 便捷判断
  isInvestor: boolean;
  isIssuer: boolean;
  isAdmin: boolean;
  investorType: 'retail' | 'accredited' | 'institutional' | null;
  issuerType: 'project' | 'intermediary' | null;

  // 演示模式开关
  demoModeEnabled: boolean;
  toggleDemoMode: () => void;
}

const DemoModeContext = createContext<DemoModeContextType | undefined>(undefined);

const DEMO_ROLE_KEY = 'rwa_demo_role';
const DEMO_WALLET_KEY = 'rwa_demo_wallet_connected';
const DEMO_MODE_KEY = 'rwa_demo_mode_enabled';

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const [currentRole, setCurrentRole] = useState<DemoRole | null>(null);
  const [isWalletConnected, setIsWalletConnected] = useState(false);
  const [demoModeEnabled, setDemoModeEnabled] = useState(false);

  useEffect(() => {
    const rawStoredRole = localStorage.getItem(DEMO_ROLE_KEY) as DemoRole | null;
    const storedRole =
      rawStoredRole === 'issuer_intermediary' ? 'intermediary_licensed' : rawStoredRole;
    const storedWallet = localStorage.getItem(DEMO_WALLET_KEY) === 'true';
    const storedMode = localStorage.getItem(DEMO_MODE_KEY) === 'true';
    if (storedRole) {
      setCurrentRole(storedRole);
      localStorage.setItem(DEMO_ROLE_KEY, storedRole);
    }
    if (storedWallet) setIsWalletConnected(true);
    setDemoModeEnabled(storedMode);
  }, []);

  const roleConfig = currentRole ? DEMO_ROLE_CONFIGS.find(r => r.key === currentRole) || null : null;

  const switchRole = useCallback((role: DemoRole) => {
    const normalizedRole = role === 'issuer_intermediary' ? 'intermediary_licensed' : role;
    setCurrentRole(normalizedRole);
    localStorage.setItem(DEMO_ROLE_KEY, normalizedRole);
    // 切换角色时重置钱包连接状态
    setIsWalletConnected(false);
    localStorage.removeItem(DEMO_WALLET_KEY);
  }, []);

  const clearRole = useCallback(() => {
    setCurrentRole(null);
    setIsWalletConnected(false);
    localStorage.removeItem(DEMO_ROLE_KEY);
    localStorage.removeItem(DEMO_WALLET_KEY);
  }, []);

  const connectWallet = useCallback(() => {
    setIsWalletConnected(true);
    localStorage.setItem(DEMO_WALLET_KEY, 'true');
  }, []);

  const disconnectWallet = useCallback(() => {
    setIsWalletConnected(false);
    localStorage.removeItem(DEMO_WALLET_KEY);
  }, []);

  const toggleDemoMode = useCallback(() => {
    setDemoModeEnabled(prev => {
      const next = !prev;
      localStorage.setItem(DEMO_MODE_KEY, String(next));
      if (!next) {
        // 关闭演示模式时清理
        setCurrentRole(null);
        setIsWalletConnected(false);
        localStorage.removeItem(DEMO_ROLE_KEY);
        localStorage.removeItem(DEMO_WALLET_KEY);
      }
      return next;
    });
  }, []);

  const wallet = currentRole && isWalletConnected
    ? { ...DEMO_WALLETS[currentRole], connected: true }
    : currentRole
    ? { ...DEMO_WALLETS[currentRole], connected: false }
    : null;

  const isInvestor = currentRole?.startsWith('investor_') || false;
  const isIssuer = currentRole?.startsWith('issuer_') || false;
  const isAdmin = currentRole === 'admin';

  const investorType = isInvestor
    ? (currentRole!.replace('investor_', '') as 'retail' | 'accredited' | 'institutional')
    : null;

  const issuerType = isIssuer
    ? (currentRole!.replace('issuer_', '') as 'project' | 'intermediary')
    : null;

  return (
    <DemoModeContext.Provider
      value={{
        currentRole,
        roleConfig,
        switchRole,
        clearRole,
        wallet,
        isWalletConnected,
        connectWallet,
        disconnectWallet,
        isInvestor,
        isIssuer,
        isAdmin,
        investorType,
        issuerType,
        demoModeEnabled,
        toggleDemoMode,
      }}
    >
      {children}
    </DemoModeContext.Provider>
  );
}

export function useDemoMode(): DemoModeContextType {
  const context = useContext(DemoModeContext);
  if (context === undefined) {
    return {
      currentRole: null,
      roleConfig: null,
      switchRole: () => {},
      clearRole: () => {},
      wallet: null,
      isWalletConnected: false,
      connectWallet: () => {},
      disconnectWallet: () => {},
      isInvestor: false,
      isIssuer: false,
      isAdmin: false,
      investorType: null,
      issuerType: null,
      demoModeEnabled: false,
      toggleDemoMode: () => {},
    };
  }
  return context;
}
