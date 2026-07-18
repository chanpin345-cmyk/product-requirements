'use client';

export type ReviewFeedbackAudience = 'issuer' | 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'licensed_entity' | 'contract_tech_firm';
export type ReviewFeedbackStatus = 'rejected' | 'resubmitted';

export interface ReviewFeedback {
  id: string;
  assetId: string;
  assetName: string;
  assetCode: string;
  audience: ReviewFeedbackAudience;
  audienceLabel: string;
  title: string;
  reason: string;
  fileName?: string;
  status: ReviewFeedbackStatus;
  source: 'admin_asset_review';
  createdAt: string;
  resubmittedAt?: string;
}

const REVIEW_FEEDBACK_STORAGE_KEY = 'rwa_platform_review_feedback';

function canUseStorage() {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

export function getReviewFeedbacks(): ReviewFeedback[] {
  if (!canUseStorage()) return [];

  try {
    const raw = window.localStorage.getItem(REVIEW_FEEDBACK_STORAGE_KEY);
    return raw ? JSON.parse(raw) as ReviewFeedback[] : [];
  } catch {
    return [];
  }
}

export function saveReviewFeedbacks(feedbacks: ReviewFeedback[]) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(REVIEW_FEEDBACK_STORAGE_KEY, JSON.stringify(feedbacks));
}

export function addReviewFeedback(feedback: Omit<ReviewFeedback, 'id' | 'status' | 'source' | 'createdAt'>) {
  const feedbacks = getReviewFeedbacks();
  const next: ReviewFeedback = {
    ...feedback,
    id: `review_feedback_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    status: 'rejected',
    source: 'admin_asset_review',
    createdAt: new Date().toISOString(),
  };

  saveReviewFeedbacks([next, ...feedbacks]);
  return next;
}

export function getReviewFeedbacksForAudience(audience: ReviewFeedbackAudience) {
  return getReviewFeedbacks().filter(item => item.audience === audience && item.status === 'rejected');
}

export function markReviewFeedbackResubmitted(feedbackId: string) {
  const feedbacks = getReviewFeedbacks();
  const next = feedbacks.map(item => item.id === feedbackId
    ? { ...item, status: 'resubmitted' as const, resubmittedAt: new Date().toISOString() }
    : item);
  saveReviewFeedbacks(next);
  return next;
}
