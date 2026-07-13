'use client';

import { useEffect, useState } from 'react';

export type CollaborationStatus =
  | 'not_started'
  | 'notified'
  | 'materials_in_progress'
  | 'broker_review_pending'
  | 'ready_for_broker_review'
  | 'ready_for_admin_review';

export type IssuerSubmissionStage =
  | 'draft'
  | 'collaboration_in_progress'
  | 'submitted_to_broker'
  | 'broker_approved'
  | 'submitted_to_admin'
  | 'admin_rejected'
  | 'admin_approved';

export type AdminInitialReviewStatus = 'pending' | 'approved' | 'rejected';

export type TokenizationWorkflowStatus =
  | 'not_ready'
  | 'pending_tokenization'
  | 'pending_admin_initial_review'
  | 'tokenizing'
  | 'tokenized';

export type InvestorListingStatus =
  | 'not_ready'
  | 'ready_to_apply'
  | 'pending_admin_review'
  | 'approved'
  | 'rejected';

export interface SecretaryMaintenanceRecord {
  nav?: number;
  annualYield?: number;
  dividendRate?: string;
  notes?: string;
  documentNames: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface RwaWorkflowState {
  assetId: string;
  collaborationStatus: CollaborationStatus;
  issuerSubmissionStage: IssuerSubmissionStage;
  adminInitialReviewStatus: AdminInitialReviewStatus;
  tokenizationStatus: TokenizationWorkflowStatus;
  investorListingStatus: InvestorListingStatus;
  latestStatusNote?: string;
  lastUpdatedAt: string;
  lastUpdatedBy: string;
  secretaryMaintenance?: SecretaryMaintenanceRecord;
}

interface WorkflowProductLike {
  id: string;
  status: string;
  initialNav?: number;
  expectedReturn?: number;
}

const STORAGE_KEY = 'starrysea_rwa_workflow_states';
const WORKFLOW_EVENT = 'starrysea-rwa-workflow-changed';

function normalizeCollaborationStatus(status: unknown): CollaborationStatus {
  if (status === 'issuer_reviewing') return 'broker_review_pending';
  if (
    status === 'not_started' ||
    status === 'notified' ||
    status === 'materials_in_progress' ||
    status === 'broker_review_pending' ||
    status === 'ready_for_broker_review' ||
    status === 'ready_for_admin_review'
  ) {
    return status;
  }
  return 'materials_in_progress';
}

function nowIso() {
  return new Date().toISOString();
}

function readStates(): RwaWorkflowState[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];
  try {
    const parsed = JSON.parse(stored) as Partial<RwaWorkflowState>[];
    return parsed.filter((item): item is RwaWorkflowState => {
      return Boolean(
        item &&
        typeof item.assetId === 'string' &&
        item.assetId.trim().length > 0 &&
        typeof item.collaborationStatus === 'string' &&
        typeof item.issuerSubmissionStage === 'string' &&
        typeof item.adminInitialReviewStatus === 'string' &&
        typeof item.tokenizationStatus === 'string' &&
        typeof item.investorListingStatus === 'string',
      );
    }).map((item) => ({
      ...item,
      collaborationStatus: normalizeCollaborationStatus(item.collaborationStatus),
    }));
  } catch {
    return [];
  }
}

function writeStates(states: RwaWorkflowState[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(states));
}

function notifyWorkflowStateChanged(assetId: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(WORKFLOW_EVENT, {
      detail: {
        assetId,
        updatedAt: nowIso(),
      },
    }),
  );
}

export function getStoredRwaWorkflowStates() {
  return readStates();
}

export function deriveDefaultWorkflowState(product?: WorkflowProductLike | null, assetId?: string): RwaWorkflowState {
  const timestamp = nowIso();
  const baseAssetId = product?.id || assetId || 'unknown';

  if (!product) {
    return {
      assetId: baseAssetId,
      collaborationStatus: 'not_started',
      issuerSubmissionStage: 'draft',
      adminInitialReviewStatus: 'pending',
      tokenizationStatus: 'not_ready',
      investorListingStatus: 'not_ready',
      latestStatusNote: '项目尚未进入协作与审核流程。',
      lastUpdatedAt: timestamp,
      lastUpdatedBy: '系统',
    };
  }

  if (product.status === 'approved') {
    return {
      assetId: product.id,
      collaborationStatus: 'ready_for_admin_review',
      issuerSubmissionStage: 'admin_approved',
      adminInitialReviewStatus: 'approved',
      tokenizationStatus: 'tokenized',
      investorListingStatus: 'approved',
      latestStatusNote: '历史已上线项目，默认按已完成协作、代币化与投资者门户上线处理。',
      lastUpdatedAt: timestamp,
      lastUpdatedBy: '系统迁移',
      secretaryMaintenance: {
        nav: product.initialNav,
        annualYield: product.expectedReturn,
        dividendRate: '季度分红',
        notes: '历史项目默认已完成基金秘书维护归档。',
        documentNames: ['基金秘书维护说明.pdf'],
        updatedAt: timestamp,
        updatedBy: '基金秘书',
      },
    };
  }

  if (product.status === 'rejected' || product.status === 'suspended') {
    return {
      assetId: product.id,
      collaborationStatus: 'broker_review_pending',
      issuerSubmissionStage: 'admin_rejected',
      adminInitialReviewStatus: 'rejected',
      tokenizationStatus: 'not_ready',
      investorListingStatus: 'not_ready',
      latestStatusNote: '管理后台已驳回当前申请，待发行方与中介机构补正后重新提交。',
      lastUpdatedAt: timestamp,
      lastUpdatedBy: '管理后台',
    };
  }

  return {
    assetId: product.id,
    collaborationStatus: 'materials_in_progress',
    issuerSubmissionStage: 'collaboration_in_progress',
    adminInitialReviewStatus: 'pending',
    tokenizationStatus: 'not_ready',
    investorListingStatus: 'not_ready',
    latestStatusNote: '发行方已发起项目协作，中介机构正在上传与补充资料。',
    lastUpdatedAt: timestamp,
    lastUpdatedBy: '系统',
  };
}

export function getRwaWorkflowState(assetId: string, product?: WorkflowProductLike | null) {
  const stored = readStates().find((item) => item.assetId === assetId);
  if (stored) return stored;
  return deriveDefaultWorkflowState(product, assetId);
}

export function upsertRwaWorkflowState(
  assetId: string,
  patch: Partial<Omit<RwaWorkflowState, 'assetId' | 'lastUpdatedAt'>>,
  product?: WorkflowProductLike | null,
) {
  if (!assetId || !assetId.trim()) {
    return deriveDefaultWorkflowState(product, 'unknown');
  }
  const states = readStates();
  const index = states.findIndex((item) => item.assetId === assetId);
  const base = index >= 0 ? states[index] : deriveDefaultWorkflowState(product, assetId);
  const nextState: RwaWorkflowState = {
    ...base,
    ...patch,
    assetId,
    lastUpdatedAt: nowIso(),
    lastUpdatedBy: patch.lastUpdatedBy || base.lastUpdatedBy || '系统',
    secretaryMaintenance: patch.secretaryMaintenance
      ? {
          ...base.secretaryMaintenance,
          ...patch.secretaryMaintenance,
        }
      : base.secretaryMaintenance,
  };

  const nextStates = [...states];
  if (index >= 0) nextStates[index] = nextState;
  else nextStates.push(nextState);
  writeStates(nextStates);
  notifyWorkflowStateChanged(assetId);
  return nextState;
}

export function useRwaWorkflowStateSignal() {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const handleSignal = () => setVersion((prev) => prev + 1);
    window.addEventListener(WORKFLOW_EVENT, handleSignal);
    window.addEventListener('storage', handleSignal);
    return () => {
      window.removeEventListener(WORKFLOW_EVENT, handleSignal);
      window.removeEventListener('storage', handleSignal);
    };
  }, []);

  return version;
}

export function isWorkflowInvestorVisible(
  product: WorkflowProductLike,
  workflowState?: RwaWorkflowState | null,
) {
  const state = workflowState || getRwaWorkflowState(product.id, product);
  const explicitStateExists = readStates().some((item) => item.assetId === product.id);
  if (explicitStateExists) {
    return product.status === 'approved' && state.investorListingStatus === 'approved';
  }
  return product.status === 'approved';
}

export function getWorkflowBadgeLabel(state: RwaWorkflowState) {
  if (state.investorListingStatus === 'approved') return '已上线投资者门户';
  if (state.investorListingStatus === 'pending_admin_review') return '待管理后台审核投资者门户上线申请';
  if (state.investorListingStatus === 'ready_to_apply') return '已完成RWA代币化，待申请上线投资者门户';
  if (state.tokenizationStatus === 'tokenizing') return '管理后台部署合约中';
  if (state.adminInitialReviewStatus === 'approved' && state.tokenizationStatus === 'pending_tokenization') {
    return '待持牌券商提交RWA代币化申请';
  }
  if (state.tokenizationStatus === 'pending_admin_initial_review') return '待管理后台首发审核';
  if (state.tokenizationStatus === 'pending_tokenization') return '待RWA代币化';
  if (state.adminInitialReviewStatus === 'approved') return '首发审核通过';
  if (state.issuerSubmissionStage === 'submitted_to_admin') return '待管理后台首发审核';
  if (state.issuerSubmissionStage === 'broker_approved') return '持牌券商已复核通过';
  if (state.issuerSubmissionStage === 'submitted_to_broker') return '持牌券商复核中';
  if (state.collaborationStatus === 'ready_for_broker_review') return '待持牌券商复核';
  if (state.collaborationStatus === 'ready_for_admin_review') return '资料已齐备';
  if (state.collaborationStatus === 'broker_review_pending') return '待持牌券商复核';
  if (state.collaborationStatus === 'materials_in_progress') return '中介机构协作中';
  if (state.collaborationStatus === 'notified') return '已通知中介机构协作';
  return '待发起协作';
}

export function getWorkflowStepSummary(state: RwaWorkflowState) {
  return [
    {
      key: 'collaboration',
      label: '中介协作',
      value:
        state.collaborationStatus === 'ready_for_admin_review' || state.collaborationStatus === 'ready_for_broker_review'
          ? '资料齐备'
          : state.collaborationStatus === 'broker_review_pending'
            ? '待持牌券商复核'
            : state.collaborationStatus === 'materials_in_progress'
              ? '上传中'
              : state.collaborationStatus === 'notified'
                ? '已通知'
                : '未开始',
    },
    {
      key: 'broker_review',
      label: '持牌券商复核',
      value:
        state.issuerSubmissionStage === 'submitted_to_admin' || state.adminInitialReviewStatus === 'approved' || state.tokenizationStatus === 'tokenizing' || state.tokenizationStatus === 'tokenized'
          ? '已完成'
          : state.issuerSubmissionStage === 'broker_approved'
            ? '已通过'
            : state.issuerSubmissionStage === 'submitted_to_broker'
            ? '复核中'
              : state.collaborationStatus === 'ready_for_broker_review'
                ? '待处理'
                : '未提交',
    },
    {
      key: 'platform_initial_review',
      label: '管理后台首发审核',
      value:
        state.adminInitialReviewStatus === 'approved'
          ? '已通过'
          : state.adminInitialReviewStatus === 'rejected'
            ? '已驳回'
            : state.issuerSubmissionStage === 'submitted_to_admin' || state.tokenizationStatus === 'pending_admin_initial_review'
              ? '审核中'
              : '未提交',
    },
    {
      key: 'tokenization',
      label: 'RWA代币化',
      value:
        state.tokenizationStatus === 'tokenized'
          ? '已完成'
          : state.tokenizationStatus === 'tokenizing'
            ? '部署合约中'
            : state.adminInitialReviewStatus === 'approved' && state.tokenizationStatus === 'pending_tokenization'
              ? '待券商发起代币化'
            : state.tokenizationStatus === 'pending_admin_initial_review'
              ? '待管理后台首发审核'
            : state.tokenizationStatus === 'pending_tokenization'
              ? '待RWA代币化'
              : '未就绪',
    },
    {
      key: 'listing',
      label: '投资者门户上线',
      value:
        state.investorListingStatus === 'approved'
          ? '已上线'
          : state.investorListingStatus === 'pending_admin_review'
            ? '待上线申请审核'
            : state.investorListingStatus === 'ready_to_apply'
              ? '待申请上线投资者门户'
            : state.investorListingStatus === 'rejected'
                ? '已驳回'
                : '未开始',
    },
  ];
}
