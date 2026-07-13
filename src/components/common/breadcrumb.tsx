'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

const PATH_MAP: Record<string, BreadcrumbItem[]> = {
  '/investor': [{ label: '我的仪表盘', href: '/investor' }],
  '/investor/assets': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '投资广场', href: '/investor/assets' },
  ],
  '/investor/assets/[id]': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '投资广场', href: '/investor/assets' },
    { label: '产品详情' },
  ],
  '/investor/subscribe/[id]': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '投资广场', href: '/investor/assets' },
    { label: '认购' },
  ],
  '/investor/portfolio': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '资产持仓', href: '/investor/portfolio' },
  ],
  '/investor/holdings/[id]': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '资产持仓', href: '/investor/portfolio' },
    { label: '持仓详情' },
  ],
  '/investor/subscriptions': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '认购记录', href: '/investor/subscriptions' },
  ],
  '/investor/subscriptions/[id]': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '认购记录', href: '/investor/subscriptions' },
    { label: '认购详情' },
  ],
  '/investor/redemptions': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '赎回记录', href: '/investor/redemptions' },
  ],
  '/investor/redemptions/[id]': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '赎回记录', href: '/investor/redemptions' },
    { label: '赎回详情' },
  ],
  '/investor/redeem/[id]': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '资产持仓', href: '/investor/portfolio' },
    { label: '赎回' },
  ],
  '/investor/dividends': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '收益分红', href: '/investor/dividends' },
  ],
  '/investor/history': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '交易历史', href: '/investor/history' },
  ],
  '/investor/history/[id]': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '交易历史', href: '/investor/history' },
    { label: '交易详情' },
  ],
  '/investor/settings': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '设置', href: '/investor/settings' },
  ],
  '/investor/smart-advisor': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '智能投顾', href: '/investor/smart-advisor' },
  ],
  '/investor/community': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '投资者社区', href: '/investor/community' },
  ],
  '/investor/dashboard': [
    { label: '我的仪表盘', href: '/investor' },
    { label: '数据看板', href: '/investor/dashboard' },
  ],
};

function getBreadcrumbItems(pathname: string): BreadcrumbItem[] {
  if (PATH_MAP[pathname]) {
    return PATH_MAP[pathname];
  }

  for (const [pattern, items] of Object.entries(PATH_MAP)) {
    if (pattern.includes('[id]')) {
      const basePath = pattern.replace('/[id]', '');
      if (pathname.startsWith(basePath)) {
        return items;
      }
    }
  }

  return [{ label: '首页', href: '/' }];
}

interface BreadcrumbProps {
  className?: string;
}

export function Breadcrumb({ className }: BreadcrumbProps) {
  const pathname = usePathname();
  const items = getBreadcrumbItems(pathname);

  return (
    <nav className={cn('flex items-center gap-2 text-sm', className)}>
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          {index > 0 && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          {item.href ? (
            <Link
              href={item.href}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </div>
      ))}
    </nav>
  );
}