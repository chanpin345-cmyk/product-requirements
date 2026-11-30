'use client';

import { DEMO_DATA_VERSION } from '@/lib/warehouse-tokenization';

/**
 * 仓单凭证数字化 · 演示数据重置
 * 一键清除仓单凭证数字化专项的全部 localStorage 持久化数据，回到演示种子态；
 * 各 lib 在 key 缺失时会自动重建种子（getWarehouseTokenizationState / getPledgePoolConfig 等读取路径兜底）。
 */

/** 仓单凭证数字化专项涉及的存储 key（状态机 / 质押池配置 / 数字凭证创建任务派发 / 合约工作台记录 / 企业信息 / MPC 钱包 V9.0） */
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
  'rwa_admin_whitelist',
];

export interface DemoResetResult {
  clearedKeys: string[];
  clearedCount: number;
}

/** 重置仓单凭证数字化演示数据：清除专项 key + 广播状态刷新事件（各页 signal hook 监听后自动重读种子）。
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
  // V9.59 修订：授信不回写种子——重置后授信为「未申请」空态，企业需重新走 KYB→授信申请全流程
  //（授信种子演示批随之废止；质押审批演示前需先完成一轮授信双审，或由演示者在授信管理页走双审批）
  // 广播状态事件：仓单状态机 + 质押池配置 + MPC 钱包 + 授信（各门户页面监听后即时刷新为种子态）
  window.dispatchEvent(new CustomEvent('starrysea-warehouse-tokenization-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  window.dispatchEvent(new CustomEvent('starrysea-pledge-pool-config-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  window.dispatchEvent(new CustomEvent('starrysea-mpc-wallet-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  window.dispatchEvent(new CustomEvent('starrysea-warehouse-credit-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  return { clearedKeys, clearedCount: clearedKeys.length };
}
