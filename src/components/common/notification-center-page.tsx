'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2,
  AlertTriangle,
  Info,
  Check,
  Megaphone,
  CircleDollarSign,
  FileText,
  ShoppingBag,
  Briefcase,
  Trash2,
  Inbox,
  Landmark,
} from 'lucide-react';
import { useInvestorData } from '@/contexts/investor-data-context';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getReviewFeedbacksForAudience } from '@/lib/review-feedback';
import { getStoredIssuerTaskAssignments } from '@/lib/intermediary-task-assignments';
import {
  getIntermediaryType,
  isLicensedIntermediary,
  isFundSecretary,
  type IntermediaryType,
} from '@/contexts/demo-mode-context';
import { getCurrentIntermediaryRecord, isCustomRegisteredIntermediary } from '@/lib/intermediary-session';
import { getAllReceiptsWithState, useWarehouseTokenizationSignal } from '@/lib/warehouse-tokenization';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface Notification {
  id: string;
  type: 'success' | 'warning' | 'info' | 'error';
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  actionUrl?: string;
  source?: 'platform' | 'issuer' | 'intermediary' | 'todo' | 'system' | 'warehouse';
  actionLabel?: string;
  priority?: 'high' | 'medium' | 'low';
}

type PortalType = 'investor' | 'issuer' | 'intermediary' | 'admin' | 'scf' | 'wms';

const MOCK_NOTIFICATIONS: Notification[] = [
  { id: '1', type: 'warning', title: '审核待处理', description: '3个新的合格投资者审核申请等待处理', timestamp: '2分钟前', read: false, actionUrl: '/admin/kyc', source: 'todo', priority: 'high' },
  { id: '2', type: 'success', title: '资产发行成功', description: '全球AI算力ETF已通过终审并成功上架', timestamp: '15分钟前', read: false, source: 'system', priority: 'medium' },
  { id: '3', type: 'info', title: '分红到账', description: '绿色能源收益基金 Q3 分红已到账 $1,250', timestamp: '1小时前', read: false, source: 'system', priority: 'low' },
  { id: '4', type: 'error', title: '风险预警', description: '检测到可疑交易模式：投资者张三短时间大量赎回', timestamp: '2小时前', read: false, actionUrl: '/admin/risk-alerts', source: 'system', priority: 'high' },
  { id: '5', type: 'success', title: '合格投资者审核通过', description: 'ABC Capital Ltd. 的合格机构投资者认证已通过', timestamp: '3小时前', read: true, source: 'system', priority: 'medium' },
  { id: '6', type: 'info', title: '白名单更新', description: '5个新钱包地址已加入绿色能源收益基金白名单', timestamp: '5小时前', read: true, source: 'platform', priority: 'low' },
];

const INVESTOR_STATIC_NOTIFICATIONS: Notification[] = [
  {
    id: 'investor-platform-1',
    type: 'info',
    title: '平台提醒：KYC 资料有效期更新',
    description: '平台已更新投资者认证资料有效期提示，认购前请确认认证状态可用。',
    timestamp: '20分钟前',
    read: false,
    actionUrl: '/investor/settings',
    actionLabel: '查看认证',
    source: 'platform',
    priority: 'medium',
  },
  {
    id: 'investor-issuer-1',
    type: 'success',
    title: '发行方公告：全球美元货币市场基金月报已发布',
    description: '富通资管发布了最新运营月报，包含资产规模、NAV 和收益分配说明。',
    timestamp: '1小时前',
    read: false,
    actionUrl: '/investor/assets/1',
    actionLabel: '查看产品',
    source: 'issuer',
    priority: 'medium',
  },
  {
    id: 'investor-issuer-2',
    type: 'warning',
    title: '发行方通知：绿色能源基础设施基金赎回窗口即将开启',
    description: '下一期赎回窗口将在 3 个工作日后开启，请提前确认持仓和钱包状态。',
    timestamp: '昨天',
    read: true,
    actionUrl: '/investor/redemptions',
    actionLabel: '查看赎回',
    source: 'issuer',
    priority: 'high',
  },
];

const INTERMEDIARY_STATIC_NOTIFICATIONS: Notification[] = [
  {
    id: 'intermediary-platform-1',
    type: 'info',
    title: '平台公告：中介机构资料交付规范更新',
    description: '平台已更新中介机构资料交付规范，新增支持文件版本对比和在线批注功能。',
    timestamp: '30分钟前',
    read: false,
    actionUrl: '/intermediary/knowledge-base',
    actionLabel: '查看规范',
    source: 'platform',
    priority: 'medium',
  },
  {
    id: 'intermediary-system-1',
    type: 'success',
    title: '账户安全：登录提醒',
    description: '您的账户于 2026-07-10 09:30 在新设备登录，如非本人操作请及时修改密码。',
    timestamp: '2小时前',
    read: true,
    source: 'system',
    priority: 'low',
  },
];

const TYPE_CONFIG = {
  success: { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50' },
  warning: { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-50' },
  info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50' },
  error: { icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
};

const SOURCE_LABELS: Record<string, string> = {
  platform: '平台',
  issuer: '发行方',
  intermediary: '中介机构',
  warehouse: '仓单系统',
  todo: '待办',
  system: '系统',
};

const PRIORITY_LABELS: Record<string, string> = {
  high: '高优先级',
  medium: '中优先级',
  low: '低优先级',
};

interface NotificationCenterPageProps {
  portal: PortalType;
  title?: string;
}

export function NotificationCenterPage({ portal, title }: NotificationCenterPageProps) {
  const router = useRouter();
  const { subscriptions, dividendBatches } = useInvestorData();
  const { currentRole } = useDemoMode();
  const pendingSubscriptions = subscriptions.filter(s => ['pending_payment', 'pending_confirmation'].includes(s.status));
  const pendingDividends = dividendBatches.filter(d => d.status === 'ready');
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [activeFilter, setActiveFilter] = useState<string>('all');
  // WMS 仓库消息中心：实时读取仓单状态机待办（与凭证工作台待办数一致）
  const warehouseSignal = useWarehouseTokenizationSignal();
  /** 深链 nonce（V9.13）：点击消息时递增附加到 actionUrl，保证重复点击同签名链接也能触发质押池重放 */
  const deepLinkNonceRef = useRef(0);

  const intermediaryType = useMemo<IntermediaryType | null>(() => {
    if (portal !== 'intermediary') return null;
    const registered = getCurrentIntermediaryRecord();
    if (registered && isCustomRegisteredIntermediary(registered.contactEmail)) {
      return registered.type as IntermediaryType;
    }
    return getIntermediaryType(currentRole) || 'accounting_firm';
  }, [currentRole, portal]);

  const notifications = useMemo<Notification[]>(() => {
    if (portal === 'investor') {
      const investorTodoNotifications: Notification[] = [
        {
          id: 'investor-todo-dividend',
          type: pendingDividends.length > 0 ? 'success' : 'info',
          title: pendingDividends.length > 0 ? '我的下一步：领取待发放分红' : '我的下一步：浏览新的 RWA 产品',
          description: pendingDividends.length > 0
            ? `当前有 ${pendingDividends.length} 个分红批次可领取。`
            : '查看资产风险、收益、锁定期和 KYC 门槛。',
          timestamp: '刚刚',
          read: false,
          actionUrl: pendingDividends.length > 0 ? '/investor/dividends' : '/investor/assets',
          actionLabel: pendingDividends.length > 0 ? '领取分红' : '浏览产品',
          source: 'todo',
          priority: pendingDividends.length > 0 ? 'high' : 'low',
        },
        {
          id: 'investor-todo-subscription',
          type: pendingSubscriptions.length > 0 ? 'warning' : 'info',
          title: pendingSubscriptions.length > 0 ? '我的下一步：跟进认购确认' : '我的下一步：查看交易记录',
          description: pendingSubscriptions.length > 0
            ? `${pendingSubscriptions.length} 笔认购仍在支付或链上确认中。`
            : '复核认购、赎回和分红的完整流水。',
          timestamp: '刚刚',
          read: pendingSubscriptions.length === 0,
          actionUrl: '/investor/subscriptions',
          actionLabel: pendingSubscriptions.length > 0 ? '跟进认购' : '查看记录',
          source: 'todo',
          priority: pendingSubscriptions.length > 0 ? 'high' : 'low',
        },
      ];
      return [...investorTodoNotifications, ...INVESTOR_STATIC_NOTIFICATIONS]
        .filter(n => !hiddenIds.has(n.id))
        .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
    }

    if (portal === 'intermediary' && intermediaryType) {
      const assignments = getStoredIssuerTaskAssignments().filter(
        a => a.intermediaryType === intermediaryType
      );
      const reviewFeedbacks = getReviewFeedbacksForAudience(intermediaryType);

      const pendingTasks = assignments.filter(a => a.status === 'assigned' || a.status === 'in_progress');
      const rejectedTasks = assignments.filter(a => a.status === 'blocked');

      const intermediaryTodoNotifications: Notification[] = [];

      if (rejectedTasks.length > 0) {
        const firstRejected = rejectedTasks[0];
        intermediaryTodoNotifications.push({
          id: 'intermediary-todo-rejected',
          type: 'error',
          title: `任务被驳回：${firstRejected.taskType}`,
          description: `${firstRejected.assetName} 的「${firstRejected.taskType}」任务被驳回，请查看原因并重新提交。`,
          timestamp: '10分钟前',
          read: false,
          actionUrl: '/intermediary/workbench',
          actionLabel: '去处理',
          source: 'todo',
          priority: 'high',
        });
      }

      if (pendingTasks.length > 0) {
        intermediaryTodoNotifications.push({
          id: 'intermediary-todo-pending',
          type: pendingTasks.length > 2 ? 'warning' : 'info',
          title: `待处理任务 ${pendingTasks.length} 项`,
          description: `您有 ${pendingTasks.length} 个待处理任务，请及时完成并提交审核。`,
          timestamp: '刚刚',
          read: false,
          actionUrl: '/intermediary/workbench',
          actionLabel: '查看任务',
          source: 'todo',
          priority: 'high',
        });
      }

      if (reviewFeedbacks.length > 0) {
        const firstFeedback = reviewFeedbacks[0];
        intermediaryTodoNotifications.push({
          id: 'intermediary-todo-review',
          type: 'warning',
          title: '审核反馈待处理',
          description: `${firstFeedback.assetName} 有 ${reviewFeedbacks.length} 项审核反馈需要补正。`,
          timestamp: '30分钟前',
          read: false,
          actionUrl: '/intermediary/workbench',
          actionLabel: '查看反馈',
          source: 'todo',
          priority: 'high',
        });
      }

      const deadlineNearTasks = assignments.filter(a => {
        if (a.status === 'completed') return false;
        const dueDate = new Date(a.dueDate);
        const now = new Date();
        const diffDays = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays <= 3 && diffDays >= 0;
      });

      if (deadlineNearTasks.length > 0) {
        intermediaryTodoNotifications.push({
          id: 'intermediary-todo-deadline',
          type: 'warning',
          title: '截止日期临近提醒',
          description: `有 ${deadlineNearTasks.length} 个任务将在 3 天内到期，请抓紧处理。`,
          timestamp: '1小时前',
          read: false,
          actionUrl: '/intermediary/workbench',
          actionLabel: '查看详情',
          source: 'todo',
          priority: 'high',
        });
      }

      const brokerNotifications: Notification[] = [];
      if (isLicensedIntermediary(currentRole) || intermediaryType === 'licensed_entity') {
        const allAssignments = getStoredIssuerTaskAssignments();
        const pendingReview = allAssignments.filter(a => a.status === 'completed');
        const adminRejected = allAssignments.filter(a => a.status === 'blocked' && a.rejectReason?.includes('管理后台'));

        if (adminRejected.length > 0) {
          brokerNotifications.push({
            id: 'broker-todo-admin-reject',
            type: 'error',
            title: `管理后台驳回 ${adminRejected.length} 项任务`,
            description: `有 ${adminRejected.length} 项任务被管理后台驳回，需要进入审核台重审。`,
            timestamp: '20分钟前',
            read: false,
            actionUrl: '/intermediary/operations/fundraising-wallets',
            actionLabel: '进入重审',
            source: 'todo',
            priority: 'high',
          });
        }

        if (pendingReview.length > 0) {
          brokerNotifications.push({
            id: 'broker-todo-review',
            type: 'warning',
            title: `待审核任务 ${pendingReview.length} 项`,
            description: `有 ${pendingReview.length} 个中介机构提交的任务等待您的审核。`,
            timestamp: '刚刚',
            read: false,
            actionUrl: '/intermediary/operations/fundraising-wallets',
            actionLabel: '去审核',
            source: 'todo',
            priority: 'high',
          });
        }
      }

      const fundSecretaryNotifications: Notification[] = [];
      if (isFundSecretary(currentRole) || intermediaryType === 'fund_secretary') {
        fundSecretaryNotifications.push({
          id: 'secretary-todo-nav',
          type: 'info',
          title: 'NAV 月度更新提醒',
          description: '本月 NAV 净值更新窗口即将关闭，请及时维护并确认披露数据。',
          timestamp: '2小时前',
          read: true,
          actionUrl: '/intermediary/secretary-ops',
          actionLabel: '去维护',
          source: 'todo',
          priority: 'medium',
        });
      }

      return [
        ...intermediaryTodoNotifications,
        ...brokerNotifications,
        ...fundSecretaryNotifications,
        ...INTERMEDIARY_STATIC_NOTIFICATIONS,
      ]
        .filter(n => !hiddenIds.has(n.id))
        .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
    }

    if (portal === 'admin') {
      return MOCK_NOTIFICATIONS
        .filter(n => !hiddenIds.has(n.id))
        .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
    }

    if (portal === 'issuer') {
      const issuerNotifications: Notification[] = [
        {
          id: 'issuer-todo-1',
          type: 'warning',
          title: '待审核资料提醒',
          description: '您有 2 项中介机构提交的资料待审核确认。',
          timestamp: '刚刚',
          read: false,
          actionUrl: '/issuer/assets',
          actionLabel: '去查看',
          source: 'todo',
          priority: 'high',
        },
        // 仓单系统（金融机构无锡仓）消息提醒样例：与弹出面板保持一致
        // 深链口径（V9.13）：actionUrl 带 receipt=<仓单ID>&filter=<质押池状态筛选>&action=<需操作消息的深链动作>，跳转后质押池页自动筛选 + 定位高亮对应仓单卡片，需操作消息自动打开对应弹窗
        {
          id: 'issuer-warehouse-1',
          type: 'success',
          title: '仓单系统：USDC 放款到账',
          description: '「健身器材仓单」（WHR107）质押数字凭证已入池，金融机构核验凭证后经金融机构管理员钱包放款 USDC 121,380 至你登记的接收钱包（0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4），计息开始。',
          timestamp: '10分钟前',
          read: false,
          actionUrl: '/issuer/warehouse/pledge-pool?receipt=whr_107&filter=pledge_ongoing',
          actionLabel: '查看质押',
          source: 'warehouse',
          priority: 'high',
        },
        {
          id: 'issuer-warehouse-2',
          type: 'info',
          title: '仓单系统：解押申请审核通过，请确认还款',
          description: '「半导体元器件仓单」（WHR109）解押申请已由金融机构核算审核通过，核定本息 USDC 186,460.68，最晚还款日期 2026-10-24，请查看审核结果并按核定金额还款，金融机构确认回款后释放数字凭证并通知保税仓解锁。',
          timestamp: '2小时前',
          read: false,
          actionUrl: '/issuer/warehouse/pledge-pool?receipt=whr_109&filter=redeem_ongoing&action=repay',
          actionLabel: '去还款',
          source: 'warehouse',
          priority: 'medium',
        },
        {
          id: 'issuer-warehouse-3',
          type: 'warning',
          title: '仓单系统：质押审批通过待转币入池',
          description: '「家纺床品仓单」（WHR008）质押申请已审批通过（核定 USDC 70,000），请发起托管指令，由数字化凭证托管钱包系统将仓单数字化凭证转入质押池，金融机构核验后经金融机构管理员钱包放款。',
          timestamp: '昨天',
          read: true,
          actionUrl: '/issuer/warehouse/pledge-pool?receipt=whr_008&filter=pledge_ongoing&action=transfer',
          actionLabel: '去发起指令',
          source: 'warehouse',
          priority: 'medium',
        },
        {
          id: 'issuer-warehouse-4',
          type: 'error',
          title: '仓单系统：质押期限即将届满',
          description: '「健身器材仓单」质押将于 7 天后到期（宽限期 7 天），如需继续融资请尽快还款解押或与资方线下磋商展期，逾期货权将归金融机构。',
          timestamp: '昨天',
          read: true,
          actionUrl: '/issuer/warehouse/pledge-pool?receipt=whr_107&filter=pledge_ongoing',
          actionLabel: '查看仓单',
          source: 'warehouse',
          priority: 'high',
        },
        // 仓库锁仓失败（V7.5）：仓库异步回执失败，货物回可质押，引导修改后重新发起
        {
          id: 'issuer-warehouse-5',
          type: 'error',
          title: '仓单系统：仓库锁仓失败',
          description: '「进口红酒仓单」（WHR105）质押申请提交后，仓库系统锁仓回执失败（自动重试 3 次仍失败），对应货物已回「可质押」；该次质押未进入金融机构质押池审批，请查看失败原因并修改品类/数量后重新发起质押。',
          timestamp: '30分钟前',
          read: false,
          actionUrl: '/issuer/warehouse/pledge-pool?receipt=whr_105&filter=todo&action=resubmit',
          actionLabel: '去重新提交',
          source: 'warehouse',
          priority: 'high',
        },
        // 质押申请审核中：提交即仓库锁仓成功，等待金融机构人工定价审批
        {
          id: 'issuer-warehouse-6',
          type: 'info',
          title: '仓单系统：质押申请审核中',
          description: '「汽车零部件仓单」（WHR102）质押申请已提交，仓库已完成对应品类锁仓（质押期间不可提走），正等待金融机构质押池风控岗审核（人工定价）；审批通过后请按引导发起托管指令，由托管系统将仓单数字化凭证转入质押池。',
          timestamp: '昨天',
          read: false,
          actionUrl: '/issuer/warehouse/pledge-pool?receipt=whr_102&filter=pledge_ongoing',
          actionLabel: '查看审核进度',
          source: 'warehouse',
          priority: 'medium',
        },
        {
          id: 'issuer-platform-1',
          type: 'info',
          title: '平台公告：新功能上线',
          description: '发行方后台新增资产属性配置预览功能，可在发布前预览投资者展示效果。',
          timestamp: '3小时前',
          read: true,
          source: 'platform',
          priority: 'medium',
        },
      ];
      return issuerNotifications
        .filter(n => !hiddenIds.has(n.id))
        .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
    }

    if (portal === 'scf') {
      // 金融机构 SCF 后台消息（与 SCF 弹出面板保持一致）：审批/放款/核付/到期/异常
      const scfNotifications: Notification[] = [
        {
          id: 'scf-todo-1',
          type: 'warning',
          title: '质押审批提醒',
          description: '「母婴用品仓单」（WHR015）质押申请待审批，核定金额参考 USDC 26,600，请及时人工定价。',
          timestamp: '5分钟前',
          read: false,
          actionUrl: '/scf/pledges',
          actionLabel: '去审批',
          source: 'warehouse',
          priority: 'high',
        },
        {
          id: 'scf-todo-2',
          type: 'warning',
          title: '数字凭证入池 · 待放款提醒',
          description: '「酒水饮料仓单」（WHR002）仓单数字化凭证已由托管系统转入质押池，请核验入池凭证，无误后凭邮箱验证码与身份验证器验证码放款（金融机构管理员钱包执行转账）。',
          timestamp: '30分钟前',
          read: false,
          actionUrl: '/scf/pledges',
          actionLabel: '去放款',
          source: 'warehouse',
          priority: 'high',
        },
        {
          id: 'scf-todo-3',
          type: 'info',
          title: '解押申请 · 待核算审核',
          description: '「日用百货仓单」（WHR007）解押申请待核算审核，请人工核定应还本息合计与最晚还款日期，通过后用户按核定金额还款。',
          timestamp: '1小时前',
          read: false,
          actionUrl: '/scf/redemptions',
          actionLabel: '去核算审核',
          source: 'warehouse',
          priority: 'medium',
        },
        {
          id: 'scf-todo-4',
          type: 'error',
          title: '质押期限即将届满',
          description: '「健身器材仓单」等 3 笔在押质押将于 7 天后到期（宽限期 7 天），请关注到期处置或与商户磋商展期。',
          timestamp: '昨天',
          read: true,
          actionUrl: '/scf/pledges',
          actionLabel: '查看到期',
          source: 'warehouse',
          priority: 'high',
        },
        {
          id: 'scf-todo-5',
          type: 'error',
          title: '解押双指令执行失败',
          description: '「食品类仓单」仓库解锁指令执行失败，已冻结待风控核实，请重试或介入处理。',
          timestamp: '昨天',
          read: true,
          actionUrl: '/scf/redemptions',
          actionLabel: '去处理',
          source: 'warehouse',
          priority: 'high',
        },
        {
          id: 'scf-todo-6',
          type: 'info',
          title: '回款待人工确认',
          description: '「酒水饮料仓单」（WHR002）用户已按核定金额还款 USDC 14,003.36，请人工核对到账后确认回款，确认后释放数字凭证并通知保税仓解锁。',
          timestamp: '3小时前',
          read: false,
          actionUrl: '/scf/redemptions',
          actionLabel: '去确认回款',
          source: 'warehouse',
          priority: 'high',
        },
      ];
      return scfNotifications
        .filter(n => !hiddenIds.has(n.id))
        .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
    }

    if (portal === 'wms') {
      // 金融机构无锡仓 WMS 消息：实时统计待锁仓质押申请 / 待解锁解押申请（与凭证工作台待办数一致）
      void warehouseSignal;
      const all = getAllReceiptsWithState();
      const pendingLock = all.flatMap(({ receipt, state }) =>
        state.pledgeHistory.filter((p) => p.lockStatus === 'pending').map((p) => ({ receipt, pledge: p })));
      const pendingUnlock = all.flatMap(({ receipt, state }) =>
        state.redemptionHistory.filter((r) => r.approvalStatus === 'awaiting_unlock').map((r) => ({ receipt, redemption: r })));
      const firstLock = pendingLock[0];
      const firstUnlock = pendingUnlock[0];
      const wmsNotifications: Notification[] = [];
      if (pendingLock.length > 0) {
        wmsNotifications.push({
          id: 'wms-todo-lock',
          type: 'warning',
          title: `${pendingLock.length} 笔质押申请待锁仓`,
          description: firstLock
            ? `「${firstLock.receipt.name}」（${firstLock.receipt.receiptNo}）质押申请已提交，货物待本仓锁仓，请上传锁仓凭证后进入金融机构审批${pendingLock.length > 1 ? `；共 ${pendingLock.length} 笔待处理` : ''}。`
            : `有 ${pendingLock.length} 笔质押申请待上传锁仓凭证。`,
          timestamp: '刚刚',
          read: false,
          actionUrl: '/wms/lock-vouchers',
          actionLabel: '去上传锁仓凭证',
          source: 'warehouse',
          priority: 'high',
        });
      }
      if (pendingUnlock.length > 0) {
        wmsNotifications.push({
          id: 'wms-todo-unlock',
          type: 'info',
          title: `${pendingUnlock.length} 笔解押申请待解锁`,
          description: firstUnlock
            ? `「${firstUnlock.receipt.name}」（${firstUnlock.receipt.receiptNo}）金融机构已确认回款并返还数字凭证，货物待本仓解锁，请上传解锁仓凭证释放货权${pendingUnlock.length > 1 ? `；共 ${pendingUnlock.length} 笔待处理` : ''}。`
            : `有 ${pendingUnlock.length} 笔解押申请待上传解锁仓凭证。`,
          timestamp: '刚刚',
          read: false,
          actionUrl: '/wms/unlock-vouchers',
          actionLabel: '去上传解锁凭证',
          source: 'warehouse',
          priority: 'high',
        });
      }
      if (wmsNotifications.length === 0) {
        wmsNotifications.push({
          id: 'wms-empty',
          type: 'success',
          title: '暂无待处理凭证指令',
          description: '当前没有待锁仓或待解锁的申请，货物锁仓 / 解锁凭证均已归档。',
          timestamp: '刚刚',
          read: true,
          source: 'warehouse',
        });
      }
      return wmsNotifications
        .filter(n => !hiddenIds.has(n.id))
        .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
    }

    return MOCK_NOTIFICATIONS
      .filter(n => !hiddenIds.has(n.id))
      .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
  }, [
    hiddenIds,
    portal,
    intermediaryType,
    currentRole,
    warehouseSignal,
    pendingDividends.length,
    pendingSubscriptions.length,
    readIds,
  ]);

  const filteredNotifications = useMemo(() => {
    if (activeFilter === 'all') return notifications;
    if (activeFilter === 'unread') return notifications.filter(n => !n.read);
    if (activeFilter === 'todo') return notifications.filter(n => n.source === 'todo');
    return notifications.filter(n => n.source === activeFilter);
  }, [notifications, activeFilter]);

  const sortedNotifications = useMemo(() => {
    return [...filteredNotifications].sort((a, b) => {
      // 未读消息置顶
      if (a.read !== b.read) return a.read ? 1 : -1;
      // 待办消息次之
      if (a.source === 'todo' && b.source !== 'todo') return -1;
      if (a.source !== 'todo' && b.source === 'todo') return 1;
      return 0;
    });
  }, [filteredNotifications]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllRead = () => {
    setReadIds(new Set(notifications.map(n => n.id)));
  };

  const markRead = (id: string) => {
    setReadIds(prev => new Set(prev).add(id));
  };

  const removeNotification = (id: string) => {
    setHiddenIds(prev => new Set(prev).add(id));
  };

  const openNotification = (notification: Notification) => {
    markRead(notification.id);
    if (notification.actionUrl) {
      // V9.13 修订：附加递增 nonce——重复点击同一条消息也触发质押池深链重放（同签名不重放）
      deepLinkNonceRef.current += 1;
      const sep = notification.actionUrl.includes('?') ? '&' : '?';
      router.push(`${notification.actionUrl}${sep}n=${deepLinkNonceRef.current}`);
    }
  };

  const getSourceLabel = (source?: Notification['source']) => {
    return SOURCE_LABELS[source || 'system'] || '系统';
  };

  const getTitle = () => {
    if (title) return title;
    switch (portal) {
      case 'investor': return '投资者消息中心';
      case 'issuer': return '发行方消息中心';
      case 'intermediary': return '中介机构消息中心';
      case 'admin': return '通知中心';
      case 'scf': return '金融机构 SCF 消息中心';
      case 'wms': return '金融机构无锡仓 · 消息中心';
      default: return '消息中心';
    }
  };

  const filterOptions = [
    { value: 'all', label: '全部' },
    { value: 'unread', label: '未读' },
    { value: 'todo', label: '待办' },
    { value: 'platform', label: '平台' },
    ...(portal === 'investor' ? [{ value: 'issuer' as const, label: '发行方' }] : []),
    ...(portal === 'issuer' || portal === 'scf' || portal === 'wms' ? [{ value: 'warehouse' as const, label: '仓单系统' }] : []),
    { value: 'system', label: '系统' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-4xl p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">{getTitle()}</h1>
          <p className="mt-1 text-sm text-gray-500">
            共 {notifications.length} 条消息，其中 {unreadCount} 条未读
          </p>
        </div>

        <Card className="mb-6">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">消息筛选</CardTitle>
              {unreadCount > 0 && (
                <Button variant="ghost" size="sm" className="h-8 text-xs gap-1" onClick={markAllRead}>
                  <Check className="h-3.5 w-3.5" /> 全部已读
                </Button>
              )}
            </div>
            <CardDescription>按消息来源或状态筛选查看</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="all" value={activeFilter} onValueChange={setActiveFilter} className="w-full">
              <TabsList className="flex flex-wrap h-auto gap-1 bg-transparent p-0">
                {filterOptions.map(option => (
                  <TabsTrigger
                    key={option.value}
                    value={option.value}
                    className="data-[state=active]:bg-gray-100 data-[state=active]:text-gray-900 rounded-md px-3 py-1.5 text-xs"
                  >
                    {option.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            {sortedNotifications.length === 0 ? (
              <div className="p-12 text-center">
                <Inbox className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p className="text-gray-500">暂无消息</p>
              </div>
            ) : (
              <div className="divide-y">
                {sortedNotifications.map(notification => {
                  const config = TYPE_CONFIG[notification.type];
                  const Icon = config.icon;
                  return (
                    <div
                      key={notification.id}
                      className={`group flex items-start gap-4 p-4 hover:bg-gray-50 cursor-pointer transition-colors ${!notification.read ? 'bg-blue-50/30' : ''}`}
                      onClick={() => openNotification(notification)}
                    >
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${config.bg}`}>
                        {notification.source === 'warehouse' ? (
                          <Landmark className={`h-5 w-5 ${config.color}`} />
                        ) : notification.source === 'issuer' ? (
                          <Megaphone className={`h-5 w-5 ${config.color}`} />
                        ) : notification.id.includes('dividend') ? (
                          <CircleDollarSign className={`h-5 w-5 ${config.color}`} />
                        ) : notification.id.includes('subscription') ? (
                          <FileText className={`h-5 w-5 ${config.color}`} />
                        ) : notification.id.includes('platform') ? (
                          <ShoppingBag className={`h-5 w-5 ${config.color}`} />
                        ) : notification.id.includes('todo') || notification.id.includes('broker-todo') || notification.id.includes('secretary-todo') ? (
                          <Briefcase className={`h-5 w-5 ${config.color}`} />
                        ) : (
                          <Icon className={`h-5 w-5 ${config.color}`} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {!notification.read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" />
                          )}
                          <p className={`text-sm ${!notification.read ? 'font-semibold' : 'font-medium'} text-gray-900`}>
                            {notification.title}
                          </p>
                          <Badge variant="outline" className="text-[10px] h-4 px-1.5 font-normal">
                            {getSourceLabel(notification.source)}
                          </Badge>
                          {notification.priority && notification.priority === 'high' && (
                            <Badge variant="destructive" className="text-[10px] h-4 px-1.5 font-normal">
                              {PRIORITY_LABELS[notification.priority]}
                            </Badge>
                          )}
                          {notification.priority && notification.priority !== 'high' && (
                            <Badge variant="secondary" className="text-[10px] h-4 px-1.5 font-normal">
                              {PRIORITY_LABELS[notification.priority]}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{notification.description}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <p className="text-xs text-gray-400">{notification.timestamp}</p>
                          {notification.actionLabel && (
                            <span className="text-xs font-medium text-blue-600 flex items-center gap-1">
                              {notification.actionLabel}
                              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                              </svg>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {!notification.read && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={(e) => { e.stopPropagation(); markRead(notification.id); }}
                            title="标记为已读"
                          >
                            <Check className="h-3.5 w-3.5 text-gray-500" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={(e) => { e.stopPropagation(); removeNotification(notification.id); }}
                          title="删除"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-gray-500" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
