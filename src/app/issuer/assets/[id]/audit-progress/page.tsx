'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
  FileText,
  Send,
  Building,
  User,
  History,
  ChevronRight,
  Edit,
  Zap,
  FileCheck,
  Shield,
  BookOpen,
  Scale,
  CheckSquare,
  Square,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getStoredProducts as getStoredMainProducts, type Product as MainProduct } from '@/lib/product-utils';
import { getRwaWorkflowState, getWorkflowBadgeLabel, getWorkflowStepSummary } from '@/lib/rwa-workflow-state';
import type { ProductAuditStatus, AuditRecord } from '@/types';

// Product with audit info
interface ProductAuditInfo {
  id: string;
  name: string;
  code: string;
  ticker: string;
  auditStatus: ProductAuditStatus;
  rejectReason?: string;
  revisionComment?: string;
  revisionItems?: RevisionItem[];  // 结构化的修改项列表
  sfcReferenceNumber?: string;
  sfcResult?: string;
  sfcResultDate?: string;
  sfcConditions?: string[];
  sfcRejectionReasons?: string[];  // 持牌券商复核退回原因
  auditRecords: AuditRecord[];
  updatedAt: string;
}

// 修改项类型
interface RevisionItem {
  id: string;
  type: 'document' | 'info' | 'compliance' | 'kyc';
  title: string;
  description: string;
  required: boolean;
  completed: boolean;
}

// 根据审核状态获取拒绝/修改类型的中文标签
const getRejectionTypeLabel = (status: ProductAuditStatus): string => {
  const labels: Record<ProductAuditStatus, string> = {
    draft: '草稿',
    pending_platform_review: '待发行方补充',
    platform_approved: '待持牌券商复核',
    platform_rejected: '发行方退回补正',
    pending_sfc_review: '持牌券商复核中',
    sfc_approved: '待管理后台上线审核',
    sfc_rejected: '持牌券商退回补正',
    platform_final_approved: '管理后台上线审核通过',
    platform_final_rejected: '管理后台上线审核驳回',
    rejected: '已被拒绝',
    revision: '待修改',
    approved: '审核通过',
    minting: 'RWA代币化中',
    trading: '已上线投资者门户',
  };
  return labels[status] || '未知状态';
};

const getStageLabel = (stage: string) => {
  if (stage === 'platform_first') return '发行方提报/复核';
  if (stage === 'sfc') return '持牌券商复核';
  if (stage === 'platform_final') return '管理后台上线审核';
  return stage;
};

const getStageBadgeClass = (stage: string) => {
  if (stage === 'platform_first') return 'bg-blue-100 text-blue-700';
  if (stage === 'sfc') return 'bg-indigo-100 text-indigo-700';
  if (stage === 'platform_final') return 'bg-purple-100 text-purple-700';
  return 'bg-gray-100 text-gray-700';
};

const getActionLabel = (action: string) => {
  if (action === 'submit') return '提交';
  if (action === 'approve') return '通过';
  if (action === 'reject') return '驳回';
  if (action === 'revision_request') return '要求补正';
  if (action === 'sfc_result_received') return '复核结果';
  if (action === 'resubmit') return '重新提交';
  return action;
};

const getOperatorRoleLabel = (role: string) => {
  if (role === 'issuer') return '发行方';
  if (role === 'platform_operator') return '管理后台运营';
  if (role === 'platform_compliance') return '管理后台合规';
  if (role === 'sfc') return '持牌券商后台';
  return role;
};

// 获取修改项类型对应的图标
const getRevisionItemIcon = (type: string) => {
  switch (type) {
    case 'document':
      return <FileCheck className="h-4 w-4 text-blue-600" />;
    case 'info':
      return <BookOpen className="h-4 w-4 text-purple-600" />;
    case 'compliance':
      return <Scale className="h-4 w-4 text-amber-600" />;
    case 'kyc':
      return <Shield className="h-4 w-4 text-green-600" />;
    default:
      return <AlertCircle className="h-4 w-4 text-gray-600" />;
  }
};

// 解析审核意见为结构化的修改项
function parseRevisionItems(comment: string): RevisionItem[] {
  const items: RevisionItem[] = [];
  
  // 常见的文档类要求关键词
  const documentKeywords = ['审计报告', '合约审计', '托管', '证明', '文件', '文档', '报告', 'Certificate', 'Audit'];
  const kycKeywords = ['KYC', '身份', '证件', '护照', '身份证', '人脸', '地址证明'];
  const complianceKeywords = ['合规', '监管', '披露', '风险', '投资者适当性', '反洗钱'];
  // 将注释按句号或换行分割
  const sentences = comment.split(/[。\n]+/).filter(s => s.trim().length > 5);
  
  sentences.forEach((sentence, index) => {
    const lowerSentence = sentence.toLowerCase();
    let type: RevisionItem['type'] = 'info';
    
    if (documentKeywords.some(k => lowerSentence.includes(k.toLowerCase()))) {
      type = 'document';
    } else if (kycKeywords.some(k => lowerSentence.includes(k.toLowerCase()))) {
      type = 'kyc';
    } else if (complianceKeywords.some(k => lowerSentence.includes(k.toLowerCase()))) {
      type = 'compliance';
    }

    items.push({
      id: `item-${index}`,
      type,
      title: extractTitle(sentence),
      description: sentence.trim(),
      required: true,
      completed: false,
    });
  });

  return items;
}

// 提取修改项标题
function extractTitle(sentence: string): string {
  // 尝试提取冒号前的内容作为标题
  const colonIndex = sentence.indexOf('：');
  if (colonIndex > 0 && colonIndex < 20) {
    return sentence.substring(0, colonIndex).trim();
  }
  
  // 尝试提取逗号前的内容
  const commaIndex = sentence.indexOf('，');
  if (commaIndex > 0 && commaIndex < 30) {
    return sentence.substring(0, commaIndex).trim();
  }
  
  // 否则截取前15个字
  return sentence.substring(0, Math.min(15, sentence.length)) + (sentence.length > 15 ? '...' : '');
}

const ISSUER_PRODUCTS_KEY = 'rwa_issuer_products';

function getStoredProducts(): ProductAuditInfo[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(ISSUER_PRODUCTS_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return [];
    }
  }
  return [];
}

function saveStoredProducts(products: ProductAuditInfo[]) {
  localStorage.setItem(ISSUER_PRODUCTS_KEY, JSON.stringify(products));
}

function mapProductStatusToAuditStatus(status: MainProduct['status']): ProductAuditStatus {
  if (status === 'approved') return 'trading';
  if (status === 'rejected' || status === 'suspended') return 'revision';
  if (status === 'draft') return 'draft';
  return 'pending_platform_review';
}

function buildAuditInfoFromMainProduct(product: MainProduct): ProductAuditInfo {
  const auditStatus = mapProductStatusToAuditStatus(product.status);
  const submittedAt = product.createdAt;
  const platformApprovedAt = product.updatedAt || product.createdAt;
  const baseRecords: AuditRecord[] = [
    {
      id: `generated-${product.id}-submit`,
      productId: product.id,
      stage: 'platform_first',
      action: 'submit',
      operatorName: product.issuerName || '发行方',
      operatorRole: 'issuer',
      comment: '发行方提交 RWA 资产发行申请、基础资料、初始参数和服务机构信息。',
      createdAt: submittedAt,
    },
  ];

  if (product.status === 'approved') {
    baseRecords.push(
      {
        id: `generated-${product.id}-platform-first`,
        productId: product.id,
        stage: 'platform_first',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_operator',
        result: 'approved',
        comment: '发行方已完成资料整理与内部复核，项目进入持牌券商复核阶段。',
        createdAt: platformApprovedAt,
      },
      {
        id: `generated-${product.id}-sfc`,
        productId: product.id,
        stage: 'sfc',
        action: 'sfc_result_received',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        result: 'approved',
        comment: '持牌券商复核通过，已提交管理后台进行上线审核。',
        createdAt: platformApprovedAt,
      },
      {
        id: `generated-${product.id}-final`,
        productId: product.id,
        stage: 'platform_final',
        action: 'approve',
        operatorName: '平台合规管理员',
        operatorRole: 'platform_compliance',
        result: 'approved',
        comment: '管理后台上线审核通过，项目可进入 RWA 代币化及上线申请阶段。',
        createdAt: platformApprovedAt,
      },
    );
  }

  if (product.status === 'rejected' || product.status === 'suspended') {
    baseRecords.push({
      id: `generated-${product.id}-revision`,
      productId: product.id,
      stage: 'platform_first',
      action: 'revision_request',
      operatorName: '平台管理员',
      operatorRole: 'platform_operator',
      result: 'revision',
      comment: '平台要求发行方补充发行资料、参与方文件或钱包报备信息后重新提交。',
      createdAt: platformApprovedAt,
    });
  }

  return {
    id: product.id,
    name: product.name,
    code: product.code,
    ticker: product.ticker || product.code,
    auditStatus,
    revisionComment: product.status === 'rejected' || product.status === 'suspended'
      ? '请补充发行资料、参与方交付文件、募资钱包报备文件及平台驳回意见中要求的证明材料。'
      : undefined,
    revisionItems: product.status === 'rejected' || product.status === 'suspended'
      ? [
          { id: `generated-${product.id}-doc`, type: 'document', title: '补充发行资料', description: '根据平台审核意见补充资产证明、服务机构文件或钱包报备材料。', required: true, completed: false },
          { id: `generated-${product.id}-compliance`, type: 'compliance', title: '更新合规说明', description: '补充投资者适当性、风险披露和销售辖区限制说明。', required: true, completed: false },
        ]
      : undefined,
    sfcReferenceNumber: product.status === 'approved' ? `BROKER-${product.code}-${product.id}` : undefined,
    sfcResult: product.status === 'approved' ? 'approved' : undefined,
    sfcResultDate: product.status === 'approved' ? platformApprovedAt : undefined,
    auditRecords: baseRecords,
    updatedAt: platformApprovedAt,
  };
}

// Mock demo data with detailed revision requirements
const demoProducts: ProductAuditInfo[] = [
  {
    id: '1',
    name: '全球美元货币市场基金',
    code: 'MMF-Global-USD',
    ticker: 'ybMMF',
    auditStatus: 'approved',
    sfcReferenceNumber: 'BROKER2024001230',
    sfcResult: 'approved',
    sfcResultDate: '2024-03-15T10:00:00Z',
    auditRecords: [
      {
        id: 'e1',
        productId: '1',
        stage: 'platform_first',
        action: 'submit',
        operatorName: 'Zhang Wei',
        operatorRole: 'issuer',
        createdAt: '2024-02-10T08:00:00Z',
      },
      {
        id: 'e2',
        productId: '1',
        stage: 'platform_first',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_operator',
        result: 'approved',
        comment: '协作资料齐备，系统自动流转至持牌券商复核',
        createdAt: '2024-02-12T10:00:00Z',
      },
      {
        id: 'e3',
        productId: '1',
        stage: 'sfc',
        action: 'submit',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        comment: '已提交至持牌券商复核',
        createdAt: '2024-02-12T10:05:00Z',
      },
      {
        id: 'e4',
        productId: '1',
        stage: 'sfc',
        action: 'sfc_result_received',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        result: 'approved',
        comment: '持牌券商复核通过',
        createdAt: '2024-03-15T10:00:00Z',
      },
      {
        id: 'e5',
        productId: '1',
        stage: 'platform_final',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_compliance',
        result: 'approved',
        comment: '管理后台上线审核通过，产品进入后续部署与上线准备',
        createdAt: '2024-03-15T11:00:00Z',
      },
    ],
    updatedAt: '2024-03-15T11:00:00Z',
  },
  {
    id: '2',
    name: '亚洲美元债券优选基金',
    code: 'ASF-Asia-USD',
    ticker: 'ybASF',
    auditStatus: 'revision',
    revisionComment: '请补充以下材料：1. 第三方托管证明文件 2. 更详细的投资策略说明 3. 最新合约审计报告 4. 风险披露文档更新',
    revisionItems: [
      { id: 'r1', type: 'document', title: '第三方托管证明', description: '请提供由第三方托管机构出具的最新托管证明文件，证明您的资产由合规托管机构托管。', required: true, completed: false },
      { id: 'r2', type: 'info', title: '投资策略说明', description: '请补充更详细的投资策略说明，包括但不限于：投资目标、策略执行流程、风险管理措施等。', required: true, completed: false },
      { id: 'r3', type: 'document', title: '合约审计报告', description: '根据监管要求，请提交由独立第三方审计机构出具的最新智能合约审计报告。', required: true, completed: false },
      { id: 'r4', type: 'compliance', title: '风险披露文档', description: '请更新风险披露文档，确保包含所有与该产品相关的风险因素，特别是数字资产特有的风险。', required: true, completed: false },
    ],
    auditRecords: [
      {
        id: 'a1',
        productId: '2',
        stage: 'platform_first',
        action: 'submit',
        operatorName: 'Michael Chen',
        operatorRole: 'issuer',
        createdAt: '2024-04-18T08:00:00Z',
      },
      {
        id: 'a2',
        productId: '2',
        stage: 'platform_first',
        action: 'revision_request',
        operatorName: '平台管理员',
        operatorRole: 'platform_operator',
        result: 'revision',
        comment: '请补充以下材料：1. 第三方托管证明文件 2. 更详细的投资策略说明 3. 最新合约审计报告 4. 风险披露文档更新',
        createdAt: '2024-04-19T10:00:00Z',
      },
    ],
    updatedAt: '2024-04-19T10:00:00Z',
  },
  {
    id: '3',
    name: '亚太科技股权基金',
    code: 'APE-Tech-APAC',
    ticker: 'ybAPE',
    auditStatus: 'pending_sfc_review',
    sfcReferenceNumber: 'BROKER2024001234',
    auditRecords: [
      {
        id: 'b1',
        productId: '3',
        stage: 'platform_first',
        action: 'submit',
        operatorName: 'David Tan',
        operatorRole: 'issuer',
        createdAt: '2024-04-19T09:00:00Z',
      },
      {
        id: 'b2',
        productId: '3',
        stage: 'platform_first',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_operator',
        result: 'approved',
        comment: '协作资料齐备，已自动流转持牌券商复核',
        createdAt: '2024-04-20T10:00:00Z',
      },
      {
        id: 'b3',
        productId: '3',
        stage: 'sfc',
        action: 'submit',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        comment: '已提交至持牌券商复核，批次号: BROKER2024001234',
        createdAt: '2024-04-20T10:05:00Z',
      },
    ],
    updatedAt: '2024-04-20T10:05:00Z',
  },
  {
    id: '4',
    name: 'Global Real Estate Fund',
    code: 'CE-Global-RE',
    ticker: 'ybCRE',
    auditStatus: 'approved',
    sfcReferenceNumber: 'BROKER2024001236',
    sfcResult: 'approved',
    sfcResultDate: '2024-04-20T10:00:00Z',
    auditRecords: [
      {
        id: 'd1',
        productId: '4',
        stage: 'platform_first',
        action: 'submit',
        operatorName: 'John Smith',
        operatorRole: 'issuer',
        createdAt: '2024-04-15T09:00:00Z',
      },
      {
        id: 'd2',
        productId: '4',
        stage: 'platform_first',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_operator',
        result: 'approved',
        comment: '协作资料齐备，系统自动流转至持牌券商复核',
        createdAt: '2024-04-16T09:00:00Z',
      },
      {
        id: 'd3',
        productId: '4',
        stage: 'sfc',
        action: 'submit',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        comment: '已提交至持牌券商复核',
        createdAt: '2024-04-16T09:05:00Z',
      },
      {
        id: 'd4',
        productId: '4',
        stage: 'sfc',
        action: 'sfc_result_received',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        result: 'approved',
        comment: '持牌券商复核通过',
        createdAt: '2024-04-20T10:00:00Z',
      },
      {
        id: 'd5',
        productId: '4',
        stage: 'platform_final',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_compliance',
        result: 'approved',
        comment: '管理后台上线审核通过',
        createdAt: '2024-04-20T11:00:00Z',
      },
    ],
    updatedAt: '2024-04-20T11:00:00Z',
  },
  {
    id: '6',
    name: '全球REITs不动产基金',
    code: 'GRE-REITs-Global',
    ticker: 'ybGRE',
    auditStatus: 'sfc_rejected',
    sfcReferenceNumber: 'BROKER2024001236',
    sfcResult: 'rejected',
    sfcResultDate: '2024-04-23T14:00:00Z',
    sfcRejectionReasons: [
      '项目代币参数与底层资产说明仍需补充对应关系',
      '部分服务机构交付文件版本不一致，需要统一最新版材料',
      '需要补充更多关于估值方法和发行限制的说明',
    ],
    sfcConditions: [
      '请先由发行方统一校对全部参与方资料后再重新流转',
      '建议持牌券商与基金秘书同步补充估值及发行限制说明',
    ],
    auditRecords: [
      {
        id: 'd1',
        productId: '6',
        stage: 'platform_first',
        action: 'submit',
        operatorName: 'Sarah Liu',
        operatorRole: 'issuer',
        createdAt: '2024-04-18T08:00:00Z',
      },
      {
        id: 'd2',
        productId: '6',
        stage: 'platform_first',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_operator',
        result: 'approved',
        comment: '协作资料齐备，系统自动流转至持牌券商复核',
        createdAt: '2024-04-19T09:00:00Z',
      },
      {
        id: 'd3',
        productId: '6',
        stage: 'sfc',
        action: 'sfc_result_received',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        result: 'rejected',
        comment: '持牌券商复核退回：项目结构说明与交付文件版本需补充',
        createdAt: '2024-04-23T14:00:00Z',
      },
    ],
    updatedAt: '2024-04-23T14:00:00Z',
  },
  {
    id: '5',
    name: '全球AI算力ETF',
    code: 'AIE-ETF-Global',
    ticker: 'ybAIE',
    auditStatus: 'approved',
    sfcReferenceNumber: 'BROKER2024001235',
    sfcResult: 'approved',
    sfcResultDate: '2024-04-22T10:00:00Z',
    auditRecords: [
      {
        id: 'c1',
        productId: '5',
        stage: 'platform_first',
        action: 'submit',
        operatorName: 'Emily Zhang',
        operatorRole: 'issuer',
        createdAt: '2024-04-20T14:00:00Z',
      },
      {
        id: 'c2',
        productId: '5',
        stage: 'platform_first',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_operator',
        result: 'approved',
        comment: '协作资料齐备，系统自动流转至持牌券商复核',
        createdAt: '2024-04-21T09:00:00Z',
      },
      {
        id: 'c3',
        productId: '5',
        stage: 'sfc',
        action: 'submit',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        comment: '已提交至持牌券商复核',
        createdAt: '2024-04-21T09:05:00Z',
      },
      {
        id: 'c4',
        productId: '5',
        stage: 'sfc',
        action: 'sfc_result_received',
        operatorName: '持牌券商后台',
        operatorRole: 'sfc',
        result: 'approved',
        comment: '持牌券商复核通过',
        createdAt: '2024-04-22T10:00:00Z',
      },
      {
        id: 'c5',
        productId: '5',
        stage: 'platform_final',
        action: 'approve',
        operatorName: '平台管理员',
        operatorRole: 'platform_compliance',
        result: 'approved',
        comment: '管理后台上线审核通过',
        createdAt: '2024-04-22T11:00:00Z',
      },
    ],
    updatedAt: '2024-04-22T11:00:00Z',
  },
];

export default function AuditProgressPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  
  const [mounted, setMounted] = useState(false);
  const [product, setProduct] = useState<ProductAuditInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    // 初始化demo数据
    const stored = getStoredProducts();
    if (stored.length === 0) {
      saveStoredProducts(demoProducts);
    }
    
    // 加载产品
    const products = getStoredProducts();
    const mainProduct = getStoredMainProducts().find(p => p.id === productId);
    const found = products.find(p => p.id === productId) || demoProducts.find(p => p.id === productId) || (mainProduct ? buildAuditInfoFromMainProduct(mainProduct) : null);
    setProduct(found || null);
    setLoading(false);
  }, [productId]);

  // Show loading spinner during SSR or while data is loading
  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">加载中...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="text-center py-16">
        <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">产品未找到</h2>
        <p className="text-gray-500 mb-4">该产品不存在或已被删除</p>
        <Button variant="outline" onClick={() => router.back()}>
          返回
        </Button>
      </div>
    );
  }

  const mainProduct = getStoredMainProducts().find((item) => item.id === product.id) || null;
  const workflowState = getRwaWorkflowState(product.id, mainProduct);
  const workflowSteps = getWorkflowStepSummary(workflowState);
  const canResubmit =
    workflowState.adminInitialReviewStatus === 'rejected' ||
    product.auditStatus === 'revision' ||
    product.auditStatus === 'platform_rejected' ||
    product.auditStatus === 'sfc_rejected';
  
  // 获取结构化的修改项，如果没有预设的则从注释解析
  const revisionItems = product.revisionItems || (product.revisionComment ? parseRevisionItems(product.revisionComment) : []);
  
  // 是否显示待修改面板
  const showRevisionPanel = ['revision', 'platform_rejected', 'sfc_rejected', 'platform_final_rejected'].includes(product.auditStatus);
  
  // 是否显示持牌券商复核退回面板
  const showBrokerRejectionPanel = product.auditStatus === 'sfc_rejected' && product.sfcRejectionReasons && product.sfcRejectionReasons.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">项目流程进度</h1>
            <p className="text-gray-500">{product.name} ({product.code})</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge className="px-3 py-1 bg-blue-100 text-blue-700">
            {getWorkflowBadgeLabel(workflowState)}
          </Badge>
          {canResubmit && (
            <Button asChild className="bg-blue-600 hover:bg-blue-700">
              <Link href={`/issuer/assets/${product.id}/edit`}>
                <Edit className="h-4 w-4 mr-2" />
                修改并重新提交
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href={`/issuer/assets/${product.id}`}>
              查看资产详情
            </Link>
          </Button>
        </div>
      </div>

      {/* Flow Progress */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            当前发行流程
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-4">
            {workflowSteps.map((step) => (
              <div key={step.key} className="rounded-lg border bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{step.label}</p>
                    <p className="mt-2 text-xs text-gray-500">{step.value}</p>
                  </div>
                  <Badge
                    className={cn(
                      step.value === '已完成' || step.value === '已通过' || step.value === '已上线'
                        ? 'bg-emerald-100 text-emerald-700'
                        : step.value.includes('审核中') || step.value.includes('复核中') || step.value.includes('部署')
                          ? 'bg-amber-100 text-amber-700'
                          : step.value.includes('待')
                            ? 'bg-blue-100 text-blue-700'
                            : step.value.includes('驳回')
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-700'
                    )}
                  >
                    {step.value}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-lg border bg-slate-50 p-4">
            <p className="text-xs text-muted-foreground">统一流程状态</p>
            <p className="mt-2 text-sm font-semibold text-gray-900">{getWorkflowBadgeLabel(workflowState)}</p>
            <p className="mt-1 text-xs text-muted-foreground">{workflowState.latestStatusNote}</p>
          </div>
        </CardContent>
      </Card>

      {/* Platform Revision Notice - Detailed Feedback */}
      {showRevisionPanel && (
        <Card className="border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-amber-100 rounded-full flex items-center justify-center">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <CardTitle className="text-lg text-amber-900">
                    {product.auditStatus === 'sfc_rejected' ? '持牌券商复核未通过' : '需要修改'}
                  </CardTitle>
                  <p className="text-sm text-amber-700">
                    {product.auditStatus === 'sfc_rejected' ? '持牌券商已退回当前项目，请根据反馈补正后重新提交' : '当前流程存在待补充项，请按要求完成修改'}
                  </p>
                </div>
              </div>
              <Badge className="bg-amber-100 text-amber-800 border-amber-300">
                {getRejectionTypeLabel(product.auditStatus)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Summary comment if exists */}
            {product.revisionComment && !showBrokerRejectionPanel && (
              <div className="p-4 bg-white rounded-lg border border-amber-200 mb-4">
                <p className="text-sm text-gray-700">{product.revisionComment}</p>
              </div>
            )}

            {/* Structured Revision Items */}
            {revisionItems.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-3">
                  <FileCheck className="h-4 w-4 text-amber-600" />
                  <span className="text-sm font-medium text-amber-900">需要补充/修改的内容：</span>
                  <Badge variant="outline" className="bg-white border-amber-300 text-amber-700">
                    {revisionItems.filter(i => !i.completed).length} 项待完成
                  </Badge>
                </div>
                
                {revisionItems.map((item) => (
                  <div 
                    key={item.id}
                    className="bg-white rounded-lg border border-amber-200 overflow-hidden"
                  >
                    <button
                      onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}
                      className="w-full px-4 py-3 flex items-center gap-3 hover:bg-amber-50 transition-colors"
                    >
                      <div className={cn(
                        "h-6 w-6 rounded-full flex items-center justify-center flex-shrink-0",
                        item.completed ? "bg-green-100" : "bg-amber-100"
                      )}>
                        {item.completed ? (
                          <CheckSquare className="h-4 w-4 text-green-600" />
                        ) : (
                          <Square className="h-4 w-4 text-amber-600" />
                        )}
                      </div>
                      <div className="flex-1 text-left">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900">{item.title}</span>
                          {item.required && (
                            <Badge className="text-xs bg-red-100 text-red-700">必填</Badge>
                          )}
                        </div>
                      </div>
                      {getRevisionItemIcon(item.type)}
                    </button>
                    
                    {expandedItem === item.id && (
                      <div className="px-4 pb-4 pt-0 border-t border-amber-100 bg-amber-50/50">
                        <p className="text-sm text-gray-700 mt-3 mb-3">{item.description}</p>
                        <div className="flex gap-2">
                          <Link href={`/issuer/assets/${product.id}/edit`}>
                            <Button size="sm" className="gap-1 bg-amber-600 hover:bg-amber-700">
                              <Edit className="h-3 w-3" />
                              前往修改
                            </Button>
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Quick Action */}
            <div className="flex items-center justify-between pt-4 border-t border-amber-200">
              <p className="text-sm text-amber-800">
                完成所有修改后，请重新提交审核
              </p>
              <Button asChild className="bg-amber-600 hover:bg-amber-700">
                <Link href={`/issuer/assets/${product.id}/edit`}>
                  <Edit className="h-4 w-4 mr-2" />
                  修改并重新提交
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Broker Rejection Detailed Panel */}
      {showBrokerRejectionPanel && (
        <Card className="border-red-200 bg-gradient-to-br from-red-50 to-rose-50">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-red-100 rounded-full flex items-center justify-center">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <CardTitle className="text-lg text-red-900">持牌券商复核退回详情</CardTitle>
                <p className="text-sm text-red-700">
                  反馈批次: {product.sfcReferenceNumber || 'BROKER-REVIEW'} · {product.sfcResultDate && new Date(product.sfcResultDate).toLocaleDateString('zh-CN')}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <span className="text-sm font-medium text-red-900">退回原因：</span>
              </div>
              <ul className="space-y-2">
                {product.sfcRejectionReasons?.map((reason, index) => (
                  <li key={index} className="flex items-start gap-2 p-3 bg-white rounded-lg border border-red-200">
                    <span className="h-5 w-5 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 mt-0.5">
                      {index + 1}
                    </span>
                    <span className="text-sm text-gray-700">{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {product.sfcConditions && product.sfcConditions.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-red-200">
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">处理建议：</span>
                </div>
                <ul className="space-y-2">
                  {product.sfcConditions.map((condition, index) => (
                    <li key={index} className="flex items-start gap-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <span className="text-sm text-blue-700">{condition}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-red-200">
              <p className="text-sm text-red-800">
                请根据持牌券商反馈完善资料后，重新提交并继续后续流转
              </p>
              <Button asChild className="bg-red-600 hover:bg-red-700">
                <Link href={`/issuer/assets/${product.id}/edit`}>
                  <Edit className="h-4 w-4 mr-2" />
                  修改并重新提交
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Workflow Progress Notice */}
      {(workflowState.adminInitialReviewStatus === 'approved' || workflowState.tokenizationStatus === 'tokenizing' || workflowState.tokenizationStatus === 'tokenized' || workflowState.investorListingStatus === 'ready_to_apply' || workflowState.investorListingStatus === 'pending_admin_review' || workflowState.investorListingStatus === 'approved') && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-green-900 mb-2">主流程已进入后续阶段</h3>
                <p className="text-sm text-green-700 mb-4">
                  当前页面展示的是统一后的跨平台发行链路。代币化申请、合约部署、上线投资者门户申请等动作已改由持牌券商与管理后台继续推进，发行方可回到资产详情页查看最新联动状态。
                </p>
                <Button asChild className="bg-green-600 hover:bg-green-700">
                  <Link href={`/issuer/assets/${product.id}`}>
                    查看统一资产详情
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Audit History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            审核记录
          </CardTitle>
        </CardHeader>
        <CardContent>
          {product.auditRecords.length > 0 ? (
            <div className="space-y-4">
              {product.auditRecords.map((record, i) => (
                <div key={record.id} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className={cn(
                      "h-10 w-10 rounded-full flex items-center justify-center",
                      record.action === 'approve' || 
                      (record.action === 'sfc_result_received' && record.result === 'approved') 
                        ? "bg-green-100" :
                      record.action === 'reject' 
                        ? "bg-red-100" :
                      record.action === 'revision_request' 
                        ? "bg-amber-100" :
                      "bg-blue-100"
                    )}>
                      {record.action === 'approve' || 
                       (record.action === 'sfc_result_received' && record.result === 'approved') ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : record.action === 'reject' ? (
                        <XCircle className="h-5 w-5 text-red-600" />
                      ) : record.action === 'revision_request' ? (
                        <RefreshCw className="h-5 w-5 text-amber-600" />
                      ) : record.action === 'submit' ? (
                        <Send className="h-5 w-5 text-blue-600" />
                      ) : (
                        <Clock className="h-5 w-5 text-blue-600" />
                      )}
                    </div>
                    {i < product.auditRecords.length - 1 && (
                      <div className="w-0.5 flex-1 bg-gray-200 mt-2" style={{ minHeight: '20px' }} />
                    )}
                  </div>
                  <div className="flex-1 pb-6">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={getStageBadgeClass(record.stage)}>
                        {getStageLabel(record.stage)}
                      </Badge>
                      <Badge className={
                        record.action === 'submit' ? 'bg-blue-100 text-blue-700' :
                        record.action === 'approve' ? 'bg-green-100 text-green-700' :
                        record.action === 'reject' ? 'bg-red-100 text-red-700' :
                        record.action === 'revision_request' ? 'bg-amber-100 text-amber-700' :
                        record.action === 'sfc_result_received' ? 'bg-indigo-100 text-indigo-700' :
                        'bg-gray-100 text-gray-700'
                      }>
                        {getActionLabel(record.action)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      {record.operatorRole === 'issuer' ? (
                        <User className="h-4 w-4 text-gray-400" />
                      ) : record.operatorRole === 'sfc' ? (
                        <Building className="h-4 w-4 text-gray-400" />
                      ) : (
                        <Building className="h-4 w-4 text-gray-400" />
                      )}
                      <p className="text-sm text-gray-600">
                        {record.operatorName}
                        <span className="text-gray-400 ml-2">
                          ({getOperatorRoleLabel(record.operatorRole)})
                        </span>
                      </p>
                    </div>
                    {record.comment && (
                      <div className="mt-2 p-3 bg-white rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-700">{record.comment}</p>
                      </div>
                    )}
                    <p className="text-xs text-gray-400 mt-2">
                      {new Date(record.createdAt).toLocaleString('zh-CN')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <History className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p>暂无审核记录</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Help Info */}
      <Card className="bg-slate-50">
        <CardContent className="p-4">
          <h4 className="font-medium text-gray-900 mb-2">统一发行流程说明</h4>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>1. <strong>发行方提交发行申请</strong>：发行方在发行方门户填写资产名称并选择持牌券商后提交，资产进入"待券商接管"状态。</li>
            <li>2. <strong>持牌券商接管</strong>：持牌券商在券商后台指派其他中介机构（律所、会所、技术审计、基金秘书等）、派发首发任务，并补全资产概况、底层资产、代币参数、合规信息等资料。</li>
            <li>3. <strong>中介机构协作交付</strong>：各中介机构在各自任务中心接收任务、上传文件与信息，持牌券商逐项审核全部参与方资料。</li>
            <li>4. <strong>提交证监会审核</strong>：资料审核全部通过后，持牌券商连接 Agent 权限钱包签名，将全部资料通过 API 提交证监会审批。</li>
            <li>5. <strong>管理后台上线审核</strong>：证监会审批通过后，持牌券商完成六类钱包配置并提交管理后台上线审核，管理员审核发行申请与参与方资料。</li>
            <li>6. <strong>RWA代币化与合约部署</strong>：管理后台上线审核通过后，持牌券商发起 RWA代币化申请，由管理后台执行合约部署。</li>
            <li>7. <strong>申请上线投资者门户</strong>：代币化完成后，持牌券商申请上线投资者门户。</li>
            <li>8. <strong>管理后台上线审核</strong>：管理后台审核通过后，项目完成上线流程并对投资者可见。</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
