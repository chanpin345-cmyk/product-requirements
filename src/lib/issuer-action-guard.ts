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
import { getLatestCreditApplication, getCreditValidity, isCreditInReview } from '@/lib/warehouse-credit-application';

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
      description: '需录入企业名称、企业证照编码并上传企业证照后，方可继续操作',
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

/**
 * 授信分层门控（V9.68）：
 * ① 新用户（无授信申请 / 审批中）——铸币 / 质押 / 解质押均需完成 KYB + 授信审批生效；
 * ② 已授信但失效（额度耗尽 / 过期）——仅拦质押，可申请铸币 / 解质押 / 钱包 / 销毁。
 * opensDialog=true 时调用方负责打开授信/KYB 弹窗（此处只判定）。
 */
export type CreditGateAction = 'mint' | 'pledge' | 'redeem';

export function checkCreditGate(action: CreditGateAction): { ok: boolean; title: string; description: string; noCreditAtAll: boolean } {
  const validity = getCreditValidity();
  const latest = getLatestCreditApplication();
  // V9.68 修订：额度用尽检查须在「有效授信放行」之前——validity.withinTerm 只看有效期，不看剩余额度
  const noCreditAtAll = !latest || isCreditInReview(latest);
  if (validity.hasCredit && validity.withinTerm && action === 'pledge' && getRemainingCreditSafe() <= 0) {
    return {
      ok: false,
      title: '授信额度已用尽',
      description: `生效授信 ${validity.credit?.finalLimit?.toLocaleString('zh-CN') ?? '—'} USDC 已被在途借款占用（剩余 0）——在获得有效授信审批之前不能发起新的质押借款（可申请铸币 / 解质押 / 使用钱包 / 销毁代币），请调整授信额度`,
      noCreditAtAll: false,
    };
  }
  if (validity.hasCredit && validity.withinTerm) return { ok: true, title: '', description: '', noCreditAtAll: false };
  if (noCreditAtAll) {
    const actionLabel = action === 'mint' ? '发起铸币申请' : action === 'pledge' ? '发起质押借款' : '发起解质押';
    // V9.68 修订：无授信申请（新用户）与审批中区分文案
    const hasSubmitted = Boolean(latest);
    return {
      ok: false,
      title: hasSubmitted ? '授信审批进行中' : '请先完成授信申请',
      description: hasSubmitted
        ? `授信申请（第 ${latest?.round ?? 1} 轮）正在审批中——请等待授信审批中，请耐心等待审批通过后再${actionLabel}`
        : `新用户需先完善企业信息（KYB）并提交授信申请，待汇银审批生效后方可${actionLabel}`,
      noCreditAtAll: true,
    };
  }
  // 已授信但失效：仅质押被拦（铸币/解质押放行）——过期判定（额度用尽已在上方处理）
  if (action === 'pledge') {
    const expired = validity.hasCredit && !validity.withinTerm;
    if (expired) {
      return {
        ok: false,
        title: '授信已过期',
        description: `授信有效期至 ${validity.expiresAt?.toLocaleDateString('zh-CN') ?? '—'}——在获得有效授信审批之前不能发起新的质押借款（可申请铸币 / 解质押 / 使用钱包 / 销毁代币），请重新完成授信申请`,
        noCreditAtAll: false,
      };
    }
  }
  return { ok: true, title: '', description: '', noCreditAtAll: false };
}

/** 剩余授信（避免模块环：占用计算在 tokenization 侧，本模块被其 import——运行时由 tokenization 注册 resolver） */
function getRemainingCreditSafe(): number {
  const validity = getCreditValidity();
  if (!validity.credit) return 0;
  const resolveOccupied = (globalThis as { __creditOccupiedResolver?: () => number }).__creditOccupiedResolver;
  if (!resolveOccupied) return validity.credit.finalLimit ?? 0;
  return Math.max(0, (validity.credit.finalLimit ?? 0) - resolveOccupied());
}
