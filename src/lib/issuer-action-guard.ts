'use client';

/**
 * 仓单代币化 · 发行方动作前置守卫（V9.12）
 * 联合登录后执行任何动作（铸币/质押/解质押/转币入池/确认还款/销毁）前必须依次通过：
 * ① 企业信息完善（hasWarehouseIssuerProfile）
 * ② 用户钱包激活（isWalletActivated('merchant')）
 * 返回首个未通过项及引导文案，供各页面统一拦截。
 */

import { hasWarehouseIssuerProfile } from '@/lib/warehouse-issuer-profile';
import { isWalletActivated } from '@/lib/mpc-wallet';

export type IssuerActionGuardResult = {
  ok: boolean;
  /** 未通过项：profile=企业信息未完善 / wallet=钱包未激活 */
  blocker: 'profile' | 'wallet' | null;
  title: string;
  description: string;
};

export function checkIssuerActionGuard(): IssuerActionGuardResult {
  if (!hasWarehouseIssuerProfile()) {
    return {
      ok: false,
      blocker: 'profile',
      title: '请先完善企业信息',
      description: '需录入企业名称、企业编码（统一社会信用代码）并上传企业证照后，方可继续操作',
    };
  }
  if (!isWalletActivated('merchant')) {
    return {
      ok: false,
      blocker: 'wallet',
      title: '请先激活用户钱包',
      description: '放款转入、还款转出均通过你的钱包完成——请先在「用户钱包」完成激活',
    };
  }
  return { ok: true, blocker: null, title: '', description: '' };
}
