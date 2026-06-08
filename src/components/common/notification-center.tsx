'use client';

import { useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  Check,
  Megaphone,
  CircleDollarSign,
  FileText,
  ShoppingBag,
} from 'lucide-react';
import { useInvestorData } from '@/contexts/investor-data-context';

interface Notification {
  id: string;
  type: 'success' | 'warning' | 'info' | 'error';
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  actionUrl?: string;
  source?: 'platform' | 'issuer' | 'todo' | 'system';
  actionLabel?: string;
}

const MOCK_NOTIFICATIONS: Notification[] = [
  { id: '1', type: 'warning', title: '审核待处理', description: '3个新的合格投资者审核申请等待处理', timestamp: '2分钟前', read: false, actionUrl: '/admin/kyc' },
  { id: '2', type: 'success', title: '资产发行成功', description: '全球AI算力ETF已通过终审并成功上架', timestamp: '15分钟前', read: false },
  { id: '3', type: 'info', title: '分红到账', description: '绿色能源收益基金 Q3 分红已到账 $1,250', timestamp: '1小时前', read: false },
  { id: '4', type: 'error', title: '风险预警', description: '检测到可疑交易模式：投资者张三短时间大量赎回', timestamp: '2小时前', read: false, actionUrl: '/admin/risk-alerts' },
  { id: '5', type: 'success', title: '合格投资者审核通过', description: 'ABC Capital Ltd. 的合格机构投资者认证已通过', timestamp: '3小时前', read: true },
  { id: '6', type: 'info', title: '白名单更新', description: '5个新钱包地址已加入绿色能源收益基金白名单', timestamp: '5小时前', read: true },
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
  },
];

const TYPE_CONFIG = {
  success: { icon: CheckCircle2, color: 'text-emerald-500' },
  warning: { icon: AlertTriangle, color: 'text-amber-500' },
  info: { icon: Info, color: 'text-blue-500' },
  error: { icon: AlertTriangle, color: 'text-red-500' },
};

export function NotificationCenter() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const { subscriptions, dividendBatches } = useInvestorData();
  const isInvestorPortal = pathname === '/' || pathname.startsWith('/investor') || pathname.startsWith('/auth/investor');
  const pendingSubscriptions = subscriptions.filter(s => ['pending_payment', 'pending_confirmation'].includes(s.status));
  const pendingDividends = dividendBatches.filter(d => d.status === 'ready');
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [isOpen, setIsOpen] = useState(false);

  const notifications = useMemo<Notification[]>(() => {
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
      },
    ];

    const base = isInvestorPortal
      ? [...investorTodoNotifications, ...INVESTOR_STATIC_NOTIFICATIONS]
      : MOCK_NOTIFICATIONS;

    return base
      .filter(n => !hiddenIds.has(n.id))
      .map(n => ({ ...n, read: n.read || readIds.has(n.id) }));
  }, [hiddenIds, isInvestorPortal, pendingDividends.length, pendingSubscriptions.length, readIds]);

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
      router.push(notification.actionUrl);
      setIsOpen(false);
    }
  };

  const getSourceLabel = (source?: Notification['source']) => {
    switch (source) {
      case 'platform': return '平台';
      case 'issuer': return '发行方';
      case 'todo': return '待办';
      default: return '系统';
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0" align="end">
        <div className="flex items-center justify-between p-3 border-b">
          <h3 className="font-semibold text-sm">{isInvestorPortal ? '投资者消息' : '通知中心'}</h3>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={markAllRead}>
                <Check className="h-3 w-3" /> 全部已读
              </Button>
            )}
          </div>
        </div>
        <div className="max-h-[400px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">暂无通知</p>
            </div>
          ) : (
            notifications.map(notification => {
              const config = TYPE_CONFIG[notification.type];
              const Icon = config.icon;
              return (
                <div
                  key={notification.id}
                  className={`group flex items-start gap-3 p-3 border-b last:border-0 hover:bg-gray-50 cursor-pointer ${!notification.read ? 'bg-blue-50/50' : ''}`}
                  onClick={() => openNotification(notification)}
                >
                  {notification.source === 'issuer' ? (
                    <Megaphone className="h-5 w-5 mt-0.5 flex-shrink-0 text-amber-500" />
                  ) : notification.id.includes('dividend') ? (
                    <CircleDollarSign className="h-5 w-5 mt-0.5 flex-shrink-0 text-emerald-500" />
                  ) : notification.id.includes('subscription') ? (
                    <FileText className="h-5 w-5 mt-0.5 flex-shrink-0 text-blue-500" />
                  ) : notification.id.includes('platform') ? (
                    <ShoppingBag className="h-5 w-5 mt-0.5 flex-shrink-0 text-blue-500" />
                  ) : (
                    <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${config.color}`} />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className={`truncate text-sm ${!notification.read ? 'font-semibold' : 'font-medium'} text-gray-900`}>
                        {notification.title}
                      </p>
                      <span className="shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500">
                        {getSourceLabel(notification.source)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">{notification.description}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <p className="text-xs text-gray-400">{notification.timestamp}</p>
                      {notification.actionLabel && (
                        <span className="text-xs font-medium text-blue-600">{notification.actionLabel} →</span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 flex-shrink-0 opacity-0 group-hover:opacity-100"
                    onClick={(e) => { e.stopPropagation(); removeNotification(notification.id); }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              );
            })
          )}
        </div>
        <div className="p-2 border-t text-center">
          <Button variant="ghost" size="sm" className="w-full text-xs">查看全部通知</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
