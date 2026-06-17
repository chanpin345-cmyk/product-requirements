export type InvestorKycTarget = 'accredited' | 'institutional';
export type InvestorKycUpdateStatus = 'expired' | 'rejected' | 'pending';
export type InvestorKycReviewStepKey =
  | 'kyc'
  | 'kyb'
  | 'asset'
  | 'risk-level'
  | 'rwa-exam'
  | 'disclaimer'
  | 'director'
  | 'ubo';

export type InvestorKycFormStepId =
  | 'basic'
  | 'company'
  | 'financial'
  | 'risk'
  | 'rwa'
  | 'disclaimer'
  | 'director'
  | 'ubo';

export const INVESTOR_REVIEW_STEP_TO_FORM_STEP: Record<string, InvestorKycFormStepId> = {
  kyc: 'basic',
  kyb: 'company',
  asset: 'financial',
  'risk-level': 'risk',
  'rwa-exam': 'rwa',
  disclaimer: 'disclaimer',
  director: 'director',
  ubo: 'ubo',
};

export function normalizeInvestorKycStep(step?: string | null) {
  if (!step) return null;
  return INVESTOR_REVIEW_STEP_TO_FORM_STEP[step] || step;
}

export function getInvestorKycTarget(investorType?: string | null): InvestorKycTarget {
  return investorType === 'institutional' ? 'institutional' : 'accredited';
}

export function buildInvestorKycHref({
  target,
  status,
  step,
  redirect,
  from = 'upgrade',
}: {
  target: InvestorKycTarget;
  status?: InvestorKycUpdateStatus;
  step?: InvestorKycReviewStepKey | string;
  redirect: string;
  from?: 'upgrade';
}) {
  const params = new URLSearchParams();
  params.set('target', target);
  params.set('from', from);
  if (status) params.set('status', status);
  if (step) params.set('step', step);
  params.set('redirect', redirect);
  return `/auth/investor/kyc?${params.toString()}`;
}
