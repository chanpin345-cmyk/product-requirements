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
  | 'issuer_project'             // 发行方（仓单质押演示商户）
  | 'intermediary_contract_tech' // 合约技术服务机构（仓单铸币/债权凭证任务）
  | 'scf_huiyin'                 // 金融机构供应链金融后台（质押审核/放款）
  | 'custody_system'             // RWA 代币托管钱包系统
  | 'wallet_console'             // Starrysea 钱包后台
  | 'wms_warehouse'              // 金融机构南通仓仓库管理系统 WMS
  | 'platform_admin'             // 平台管理后台（运营看板 · 入驻白名单）

// 兼容旧存储值映射（旧 localStorage 可能残留已删角色——统一映射到最近门户）

// ===== 中介机构身份判定 =====
export type IntermediaryType = 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'licensed_entity' | 'contract_tech_firm';

export function getIntermediaryType(role: DemoRole | null): IntermediaryType | null {
  if (role === 'intermediary_contract_tech') return 'contract_tech_firm';
  return null;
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
    key: 'platform_admin',
    label: '平台管理后台',
    description: '运营看板 · 入驻白名单管理',
    icon: '🛡️',
    color: 'text-violet-600',
    bgClass: 'bg-violet-50 border-violet-200 hover:bg-violet-100',
  },
  {
    key: 'issuer_project',
    label: '发行方（仓单质押商户）',
    description: '仓单资产 · 质押借款 · 还款解押',
    icon: '🏭',
    color: 'text-indigo-600',
    bgClass: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
  },
  {
    key: 'scf_huiyin',
    label: '金融机构供应链金融后台',
    description: '质押审核 · 放款 · 债权凭证 · 授信管理',
    icon: '🏦',
    color: 'text-teal-700',
    bgClass: 'bg-teal-50 border-teal-200 hover:bg-teal-100',
  },
  {
    key: 'custody_system',
    label: 'RWA 代币托管钱包系统',
    description: '三类托管地址管理 · 数字化凭证流水',
    icon: '🔐',
    color: 'text-indigo-600',
    bgClass: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100',
  },
  {
    key: 'wallet_console',
    label: 'Starrysea 钱包后台',
    description: 'MPC 钱包 · 资产 · 转账',
    icon: '👛',
    color: 'text-sky-600',
    bgClass: 'bg-sky-50 border-sky-200 hover:bg-sky-100',
  },
  {
    key: 'wms_warehouse',
    label: '金融机构南通仓 · 保税仓管理系统',
    description: '锁仓凭证 · 解锁仓凭证上传',
    icon: '🏭',
    color: 'text-amber-600',
    bgClass: 'bg-amber-50 border-amber-200 hover:bg-amber-100',
  },
  {
    key: 'intermediary_contract_tech',
    label: '合约技术服务机构',
    description: '仓单铸币任务 · 债权凭证铸造任务 · 合约工作台',
    icon: '🔧',
    color: 'text-orange-600',
    bgClass: 'bg-orange-50 border-orange-200 hover:bg-orange-100',
  },
];

// ===== 模拟钱包数据 =====
const DEMO_WALLETS: Record<DemoRole, DemoWallet> = {
  platform_admin: { address: '0xA0B1C2D3E4F5A6B7C8D9E0F1A2B3C4D5E6F7C2D3', chain: 'ethereum', balance: '2.1 ETH', connected: false },
  issuer_project: { address: '0xB9E4...2F1A', chain: 'ethereum', balance: '890.500 ETH', connected: false },
  intermediary_contract_tech: { address: '0xA4B5...6C7D', chain: 'ethereum', balance: '156.800 ETH', connected: false },
  scf_huiyin: { address: '0xC5D6...7E8F', chain: 'ethereum', balance: '64.200 ETH', connected: false },
  custody_system: { address: '0xD7E8...9F0A', chain: 'ethereum', balance: '88.400 ETH', connected: false },
  wallet_console: { address: '0xE8F9...A0B1', chain: 'ethereum', balance: '12.000 ETH', connected: false },
  wms_warehouse: { address: '0xF9A0...B1C2', chain: 'ethereum', balance: '5.600 ETH', connected: false },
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
    // 纯仓单项目：旧演示角色（investor/admin/其他中介）统一回落 contract_tech（无角色则保留空）
    const LEGACY_ROLES = ['investor_retail', 'investor_accredited', 'investor_institutional', 'issuer_intermediary', 'intermediary_law', 'intermediary_accounting', 'intermediary_security', 'intermediary_secretary', 'intermediary_licensed', 'admin'];
    const storedRole = rawStoredRole && LEGACY_ROLES.includes(rawStoredRole) ? 'intermediary_contract_tech' : rawStoredRole;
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
    const normalizedRole = role;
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

  const isInvestor = false;
  const isIssuer = currentRole === 'issuer_project';
  const isAdmin = currentRole === 'platform_admin';

  const investorType = null;

  const issuerType: 'project' | null = isIssuer ? 'project' : null;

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
