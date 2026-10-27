'use client';

import { DEMO_DATA_VERSION } from '@/lib/warehouse-tokenization';
import { seedCreditApplications } from '@/lib/warehouse-credit-application';

/**
 * 仓单代币化 · 演示数据重置
 * 一键清除仓单代币化专项的全部 localStorage 持久化数据，回到演示种子态；
 * 各 lib 在 key 缺失时会自动重建种子（getWarehouseTokenizationState / getPledgePoolConfig 等读取路径兜底）。
 */

/** 仓单代币化专项涉及的存储 key（状态机 / 质押池配置 / 铸币任务派发 / 合约工作台记录 / 企业信息 / MPC 钱包 V9.0） */
const WAREHOUSE_DEMO_KEYS = [
  'starrysea_warehouse_tokenization',
  'starrysea_pledge_pool_config',
  'starrysea_pledge_pool_changelog',
  'rwa_platform_intermediary_assignments',
  'starrysea_contract_records',
  'starrysea_warehouse_issuer_profile',
  'starrysea_mpc_wallets',
  'starrysea_mpc_wallet_verifications',
  'starrysea_mpc_wallet_passphrase_vault',
  'starrysea_mpc_wallet_2fa_vault',
  'starrysea_mpc_wallet_address_vault',
  'starrysea_mpc_wallet_recovery_codes_vault',
  'starrysea_warehouse_credit_applications',
];

export interface DemoResetResult {
  clearedKeys: string[];
  clearedCount: number;
}

/** 重置仓单代币化演示数据：清除专项 key + 广播状态刷新事件（各页 signal hook 监听后自动重读种子）。
 *  数据版本 key（starrysea_warehouse_tokenization_version）刻意保留——重置是"回到当前版本种子"而非降级。 */
export function resetWarehouseDemoData(): DemoResetResult {
  if (typeof window === 'undefined') return { clearedKeys: [], clearedCount: 0 };
  const clearedKeys: string[] = [];
  WAREHOUSE_DEMO_KEYS.forEach((key) => {
    if (localStorage.getItem(key) !== null) {
      localStorage.removeItem(key);
      clearedKeys.push(key);
    }
  });
  // 确保版本 key 就位（若此前从未写入过，避免重置后首次读取被当作"空版本"）
  if (!localStorage.getItem('starrysea_warehouse_tokenization_version')) {
    localStorage.setItem('starrysea_warehouse_tokenization_version', String(DEMO_DATA_VERSION));
    localStorage.removeItem('starrysea_custody_ledger');
    localStorage.removeItem('starrysea_custody_instructions');
  }
  // V9.59：授信演示种子显式回写（授信库空时惰性播种已废除——重置语义 = 回到明确的初始种子态）
  seedCreditApplications();
  // 广播状态事件：仓单状态机 + 质押池配置 + MPC 钱包 + 授信（各门户页面监听后即时刷新为种子态）
  window.dispatchEvent(new CustomEvent('starrysea-warehouse-tokenization-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  window.dispatchEvent(new CustomEvent('starrysea-pledge-pool-config-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  window.dispatchEvent(new CustomEvent('starrysea-mpc-wallet-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  window.dispatchEvent(new CustomEvent('starrysea-warehouse-credit-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  return { clearedKeys, clearedCount: clearedKeys.length };
}
