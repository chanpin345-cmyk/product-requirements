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
      title: '请先完成授信申请',
      description: '授信申请需同步提交客户信息及资料清单（香港/内地双公司信息与股东管理层明细）与两套申请材料',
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
  // V9.72 授信门控重定义（口径收口）：
  // ① 用户有**有效授信额度**（approved 且在有效期且剩余>0）→ 铸币/质押/解质押全放行
  // ② 用户有有效授信额度**且同时有新的授信申请审批中**（重申场景）→ 同样全放行（有效授信可用）
  // ③ 用户授信失效（过期/额度用尽）→ 仅拦**质押**（铸币/解质押放行）
  // ④ 新用户（无任何授信申请）→ 铸币/质押/解质押全拦，拦截内容跟随操作动作
  // ※ 审批中且无有效授信 = 新用户首次申请场景（isCreditInReview）→ 拦截并提示审批中
  const hasValidCredit = validity.hasCredit && validity.withinTerm && getRemainingCreditSafe() > 0;
  if (hasValidCredit) return { ok: true, title: '', description: '', noCreditAtAll: false };
  // V9.73：失效授信（过期/额度用尽）拦截**质押与铸币**——铸币产生新的可质押资产，
  // 失效授信下应提示用户先申请授信；解质押放行（已有借款的退出动作，不新增敞口）
  const hasCreditHistory = validity.hasCredit; // 有 approved 记录（可能已过期/用尽）
  if (hasCreditHistory && (action === 'pledge' || action === 'mint')) {
    const expired = !validity.withinTerm;
    const exhausted = validity.withinTerm && getRemainingCreditSafe() <= 0;
    if (expired) {
      if (action === 'mint') {
        return {
          ok: false,
          title: '授信已过期',
          description: `授信有效期至 ${validity.expiresAt?.toLocaleDateString('zh-CN') ?? '—'}——授信失效期间不能发起新的铸币申请，请先重新申请授信（汇银审批生效后方可铸币）；解质押 / 使用钱包 / 销毁代币不受影响`,
          noCreditAtAll: false,
        };
      }
      return {
        ok: false,
        title: '授信已过期',
        description: `授信有效期至 ${validity.expiresAt?.toLocaleDateString('zh-CN') ?? '—'}——在获得有效授信审批之前不能发起新的质押借款（可申请解质押 / 使用钱包 / 销毁代币），请重新完成授信申请`,
        noCreditAtAll: false,
      };
    }
    if (exhausted) {
      if (action === 'mint') {
        return {
          ok: false,
          title: '授信额度已用尽',
          description: `生效授信 ${validity.credit?.finalLimit?.toLocaleString('zh-CN') ?? '—'} USDC 已被在途借款占用（剩余 0）——授信额度用尽期间不能发起新的铸币申请，请先调整授信额度或重新申请授信；解质押 / 使用钱包 / 销毁代币不受影响`,
          noCreditAtAll: false,
        };
      }
      return {
        ok: false,
        title: '授信额度已用尽',
        description: `生效授信 ${validity.credit?.finalLimit?.toLocaleString('zh-CN') ?? '—'} USDC 已被在途借款占用（剩余 0）——在获得有效授信审批之前不能发起新的质押借款（可申请解质押 / 使用钱包 / 销毁代币），请调整授信额度`,
        noCreditAtAll: false,
      };
    }
  }
  // V9.72：「审批中」拦截仅适用新用户（无任何授信记录）——失效授信用户的重申审批不影响铸币/解押放行
  if (!latest) {
    const actionLabel = action === 'mint' ? '发起铸币申请' : action === 'pledge' ? '发起质押借款' : '发起解质押';
    return {
      ok: false,
      title: '请先完成授信申请',
      description: `新用户需先完善企业信息（KYB）并提交授信申请，待汇银审批生效后方可${actionLabel}`,
      noCreditAtAll: true,
    };
  }
  // 有授信记录但无有效授信：latest 审批中 → 按动作提示「审批中」（新用户首申场景）
  if (isCreditInReview(latest) && !hasCreditHistory) {
    const actionLabel = action === 'mint' ? '发起铸币申请' : action === 'pledge' ? '发起质押借款' : '发起解质押';
    return {
      ok: false,
      title: '授信申请正在审批中',
      description: `授信申请正在审批中——请耐心等待审批通过后再${actionLabel}`,
      noCreditAtAll: true,
    };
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
