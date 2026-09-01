'use client';

/**
 * 仓单代币化 · 演示数据重置
 * 一键清除仓单代币化专项的全部 localStorage 持久化数据，回到演示种子态；
 * 各 lib 在 key 缺失时会自动重建种子（getWarehouseTokenizationState / getPledgePoolConfig 等读取路径兜底）。
 */

/** 仓单代币化专项涉及的存储 key（状态机 / 质押池配置 / 铸币任务派发 / 合约工作台记录） */
const WAREHOUSE_DEMO_KEYS = [
  'starrysea_warehouse_tokenization',
  'starrysea_pledge_pool_config',
  'starrysea_pledge_pool_changelog',
  'rwa_platform_intermediary_assignments',
  'starrysea_contract_records',
];

export interface DemoResetResult {
  clearedKeys: string[];
  clearedCount: number;
}

/** 重置仓单代币化演示数据：清除专项 key + 广播状态刷新事件（各页 signal hook 监听后自动重读种子） */
export function resetWarehouseDemoData(): DemoResetResult {
  if (typeof window === 'undefined') return { clearedKeys: [], clearedCount: 0 };
  const clearedKeys: string[] = [];
  WAREHOUSE_DEMO_KEYS.forEach((key) => {
    if (localStorage.getItem(key) !== null) {
      localStorage.removeItem(key);
      clearedKeys.push(key);
    }
  });
  // 广播两个状态事件：仓单状态机 + 质押池配置（四门户页面监听后即时刷新为种子态）
  window.dispatchEvent(new CustomEvent('starrysea-warehouse-tokenization-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  window.dispatchEvent(new CustomEvent('starrysea-pledge-pool-config-changed', { detail: { updatedAt: new Date().toISOString(), source: 'demo-reset' } }));
  return { clearedKeys, clearedCount: clearedKeys.length };
}
