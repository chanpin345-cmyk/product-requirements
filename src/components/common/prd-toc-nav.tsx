'use client';

import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';
import type { PrdTocItem } from '@/lib/prd-rendering';

interface PrdTocNavProps {
  items: PrdTocItem[];
  mobile?: boolean;
}

function flattenItems(items: PrdTocItem[]): PrdTocItem[] {
  return items.flatMap((item) => [item, ...flattenItems(item.children)]);
}

export function PrdTocNav({
  items,
  mobile = false,
}: PrdTocNavProps) {
  const flatItems = useMemo(() => flattenItems(items), [items]);
  const [activeId, setActiveId] = useState<string>(flatItems[0]?.id ?? '');

  useEffect(() => {
    if (typeof window === 'undefined' || flatItems.length === 0) {
      return;
    }

    const updateActive = () => {
      const visible = flatItems
        .map((item: PrdTocItem) => {
          const element = document.getElementById(item.id);
          if (!element) {
            return null;
          }

          return {
            id: item.id,
            top: element.getBoundingClientRect().top,
          };
        })
        .filter((item): item is { id: string; top: number } => Boolean(item));

      const current = visible
        .filter((item: { id: string; top: number }) => item.top <= 180)
        .sort((a: { id: string; top: number }, b: { id: string; top: number }) => b.top - a.top)[0]
        ?? visible[0];

      if (current) {
        setActiveId(current.id);
      }
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('hashchange', updateActive);

    return () => {
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('hashchange', updateActive);
    };
  }, [flatItems]);

  if (mobile) {
    return (
      <div className="flex flex-wrap gap-2">
        {flatItems.slice(0, 12).map((item: PrdTocItem) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            aria-current={activeId === item.id ? 'location' : undefined}
            data-active={activeId === item.id ? 'true' : 'false'}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              activeId === item.id
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white hover:text-slate-900',
            )}
          >
            {item.title}
          </a>
        ))}
      </div>
    );
  }

  return (
    <nav className="max-h-[calc(100vh-220px)] space-y-2 overflow-y-auto overscroll-contain pr-2">
      {items.map((item: PrdTocItem) => (
        <div key={item.id} className="space-y-1">
          <a
            href={`#${item.id}`}
            aria-current={activeId === item.id ? 'location' : undefined}
            data-active={activeId === item.id ? 'true' : 'false'}
            className={cn(
              'block rounded-2xl px-3 py-2 text-sm font-medium transition-colors',
              activeId === item.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
            )}
          >
            {item.title}
          </a>
          {item.children.length > 0 ? (
            <div className="ml-3 space-y-1 border-l border-slate-200 pl-3">
              {item.children.map((child) => (
                <a
                  key={child.id}
                  href={`#${child.id}`}
                  aria-current={activeId === child.id ? 'location' : undefined}
                  data-active={activeId === child.id ? 'true' : 'false'}
                  className={cn(
                    'block rounded-xl px-2 py-1.5 text-xs leading-5 transition-colors',
                    activeId === child.id
                      ? 'bg-slate-900 font-medium text-white'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
                  )}
                >
                  {child.title}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </nav>
  );
}
