// ============================================
// SFC (香港证监会) 接口模拟服务
// ============================================

import { SFCResult, AuditRecord } from '@/types';

// SFC审核请求
export interface SFCReviewRequest {
  referenceNumber: string;       // 平台分配的审核编号
  productName: string;
  productCode: string;
  issuerName: string;
  issuerRegistration: string;
  productType: string;
  totalValue: number;
  targetInvestors: string[];
  jurisdiction: string;
  documents: {
    type: string;
    name: string;
    sha256Hash: string;
  }[];
  submissionDate: string;
  platformReviewResult: string;
  platformReviewComment: string;
}

// SFC审核响应
export interface SFCReviewResponse {
  referenceNumber: string;       // SFC审核编号
  platformReferenceNumber: string; // 平台审核编号
  result: SFCResult;
  resultDate: string;
  conditions?: string[];            // 附加条件（如有）
  rejectionReasons?: string[];   // 驳回原因（如有）
  nextAction?: string;
}

// SFC审核状态
export interface SFCStatus {
  referenceNumber: string;
  status: 'submitted' | 'under_review' | 'approved' | 'rejected' | 'conditions' | 'withdrawn' | 'pending';
  submittedDate: string;
  estimatedCompletion?: string;
  currentStage?: string;
}

// 模拟SFC审核的延迟（模拟真实审核时间）
const simulateSFCDelay = (minSeconds: number = 2, maxSeconds: number = 5) => {
  const delay = Math.floor(Math.random() * (maxSeconds - minSeconds + 1)) + minSeconds;
  return new Promise(resolve => setTimeout(resolve, delay * 1000));
};

// 存储待SFC审核的产品
const pendingSFCReviews: Map<string, SFCReviewRequest> = new Map();

// 存储SFC审核结果
const sfcResults: Map<string, SFCReviewResponse> = new Map();

/**
 * 提交产品到SFC审核
 */
export async function submitToSFCReview(request: SFCReviewRequest): Promise<{ success: boolean; referenceNumber?: string; error?: string }> {
  await simulateSFCDelay(1, 2);
  
  // 生成SFC审核编号
  const sfcReferenceNumber = `SFC${new Date().getFullYear()}${String(request.referenceNumber).padStart(6, '0')}`;
  
  // 保存审核请求
  pendingSFCReviews.set(sfcReferenceNumber, request);
  
  console.log(`[SFC Mock] 产品已提交至SFC审核:`, {
    sfcReferenceNumber,
    productName: request.productName,
    submissionDate: request.submissionDate,
  });
  
  return {
    success: true,
    referenceNumber: sfcReferenceNumber,
  };
}

/**
 * 获取SFC审核状态
 */
export async function getSFCStatus(referenceNumber: string): Promise<SFCStatus | null> {
  await simulateSFCDelay(1, 1);
  
  const request = pendingSFCReviews.get(referenceNumber);
  const response = sfcResults.get(referenceNumber);
  
  if (response) {
    return {
      referenceNumber,
      status: response.result,
      submittedDate: request?.submissionDate || new Date().toISOString(),
      estimatedCompletion: undefined,
      currentStage: response.result === 'approved' ? '审核完成' : '审核中',
    };
  }
  
  // 如果还在审核中
  if (request) {
    return {
      referenceNumber,
      status: 'under_review',
      submittedDate: request.submissionDate,
      estimatedCompletion: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 预计7天后
      currentStage: '文件审查中',
    };
  }
  
  return null;
}

/**
 * 获取SFC审核结果
 */
export async function getSFCResult(referenceNumber: string): Promise<SFCReviewResponse | null> {
  await simulateSFCDelay(1, 1);
  return sfcResults.get(referenceNumber) || null;
}

/**
 * 模拟SFC审核流程（供演示使用）
 * 实际项目中，SFC会通过API主动推送审核结果
 */
export async function simulateSFCReviewProcess(
  sfcReferenceNumber: string,
  simulateResult: 'approved' | 'rejected' | 'conditions' = 'approved'
): Promise<SFCReviewResponse> {
  await simulateSFCDelay(3, 5); // 模拟审核时间
  
  const request = pendingSFCReviews.get(sfcReferenceNumber);
  
  let response: SFCReviewResponse;
  
  if (simulateResult === 'approved') {
    response = {
      referenceNumber: sfcReferenceNumber,
      platformReferenceNumber: request?.referenceNumber || '',
      result: 'approved',
      resultDate: new Date().toISOString(),
      nextAction: '请平台管理员根据审核结果进行最终审批',
    };
  } else if (simulateResult === 'rejected') {
    response = {
      referenceNumber: sfcReferenceNumber,
      platformReferenceNumber: request?.referenceNumber || '',
      result: 'rejected',
      resultDate: new Date().toISOString(),
      rejectionReasons: [
        '产品结构不符合香港证监会相关规定',
        '风险披露不够充分',
        '需要补充第三方托管证明文件',
      ],
      nextAction: '请发行方根据驳回原因修改后重新提交',
    };
  } else {
    response = {
      referenceNumber: sfcReferenceNumber,
      platformReferenceNumber: request?.referenceNumber || '',
      result: 'conditions',
      resultDate: new Date().toISOString(),
      conditions: [
        '必须增加投资者适当性管理措施',
        '需要提供更详细的流动性风险管理方案',
        '代币化结构需符合SFC相关指引',
      ],
      nextAction: '请发行方满足上述条件后重新提交SFC审核',
    };
  }
  
  sfcResults.set(sfcReferenceNumber, response);
  
  console.log(`[SFC Mock] 审核结果已生成:`, {
    sfcReferenceNumber,
    result: response.result,
    resultDate: response.resultDate,
  });
  
  return response;
}

/**
 * 创建审核记录
 */
export function createAuditRecord(
  productId: string,
  stage: AuditRecord['stage'],
  action: AuditRecord['action'],
  operatorName: string,
  operatorRole: AuditRecord['operatorRole'],
  options?: {
    result?: AuditRecord['result'];
    comment?: string;
  }
): AuditRecord {
  return {
    id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    productId,
    stage,
    action,
    operatorId: `operator_${Date.now()}`,
    operatorName,
    operatorRole,
    result: options?.result,
    comment: options?.comment,
    createdAt: new Date().toISOString(),
  };
}

/**
 * 获取审核状态中文描述
 */
export function getAuditStatusText(status: string): string {
  const statusMap: Record<string, string> = {
    'draft': '草稿',
    'pending_broker_takeover': '待持牌券商接管',
    'broker_in_progress': '持牌券商处理中',
    'pending_sfc_review': '待证监会审核',
    'sfc_approved': '证监会审核通过',
    'sfc_rejected': '证监会审核驳回',
    'broker_supplementing': '券商准备发起上线申请中',
    'pending_listing_review': '待管理后台上线审核',
    'listing_review_approved': '上线审核通过',
    'listing_review_rejected': '上线审核驳回',
    'approved': '审核通过',
    'rejected': '已驳回',
    'revision': '待修改',
    'trading': '已上线',
  };
  return statusMap[status] || status;
}

/**
 * 获取审核状态颜色
 */
export function getAuditStatusColor(status: string): string {
  const colorMap: Record<string, string> = {
    'draft': 'bg-gray-100 text-gray-700',
    'pending_broker_takeover': 'bg-blue-100 text-blue-700',
    'broker_in_progress': 'bg-cyan-100 text-cyan-700',
    'pending_sfc_review': 'bg-indigo-100 text-indigo-700',
    'sfc_approved': 'bg-green-100 text-green-700',
    'sfc_rejected': 'bg-red-100 text-red-700',
    'broker_supplementing': 'bg-amber-100 text-amber-700',
    'pending_listing_review': 'bg-violet-100 text-violet-700',
    'listing_review_approved': 'bg-emerald-100 text-emerald-700',
    'listing_review_rejected': 'bg-red-100 text-red-700',
    'approved': 'bg-green-100 text-green-700',
    'rejected': 'bg-red-100 text-red-700',
    'revision': 'bg-amber-100 text-amber-700',
    'trading': 'bg-green-100 text-green-700',
  };
  return colorMap[status] || 'bg-gray-100 text-gray-700';
}

/**
 * 获取流程步骤
 *
 * 新5步上线流程（原"持牌券商补充上线资料"步骤合并至发起上线申请时同步提交）：
 * 1. 发行方提交 → 2. 持牌券商接管 → 3. 证监会审核
 * 4. 管理后台上线审核（券商发起上线申请时同步提交项目基础信息资料） → 5. 上线
 */
export function getAuditFlowSteps(currentStatus: string): {
  step: number;
  key: string;
  title: string;
  description: string;
  status: 'completed' | 'current' | 'pending' | 'rejected';
}[] {
  const allSteps = [
    {
      step: 1,
      key: 'issuer_submit',
      title: '发行方提交',
      description: '发行方填写资产名称，并选择持牌券商后提交上线申请',
    },
    {
      step: 2,
      key: 'broker_takeover',
      title: '持牌券商接管',
      description: '持牌券商接管项目，指派中介机构并派发各机构任务',
    },
    {
      step: 3,
      key: 'sfc_review',
      title: '证监会审核',
      description: '持牌券商复核通过后，将项目材料提交至香港证监会进行审核',
    },
    {
      step: 4,
      key: 'listing_review',
      title: '管理后台上线审核',
      description: '证监会审核通过后，持牌券商发起上线投资者门户申请并同步提交项目基础信息资料，管理后台进行单次合并审核',
    },
    {
      step: 5,
      key: 'listing',
      title: '上线',
      description: '审核通过后产品正式上线交易',
    },
  ];

  const statusStepMap: Record<string, number> = {
    'draft': 0,
    'pending_broker_takeover': 1,
    'broker_in_progress': 2,
    'pending_sfc_review': 2,
    'sfc_approved': 3,
    'sfc_rejected': -3,
    'broker_supplementing': 3,
    'pending_listing_review': 4,
    'listing_review_approved': 5,
    'listing_review_rejected': -4,
    'approved': 5,
    'rejected': -4,
    'revision': 0,
    'trading': 5,
  };

  const currentStep = statusStepMap[currentStatus] || 0;

  return allSteps.map(s => {
    let status: 'completed' | 'current' | 'pending' | 'rejected';
    if (currentStep < 0) {
      const rejectedStep = Math.abs(currentStep) - 1;
      status = s.step === rejectedStep
        ? 'rejected'
        : (s.step < rejectedStep ? 'completed' : 'pending');
    } else {
      status = s.step < currentStep
        ? 'completed'
        : (s.step === currentStep ? 'current' : 'pending');
    }
    return { ...s, status };
  });
}
