'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';
import { getStoredProducts } from '@/lib/product-utils';

const STORAGE_KEY = 'rwa_intermediary_project_context';
const PARAM_KEY = 'project';

type ProjectContextValue = string | 'all';

function normalizeProjectKey(value: string) {
  return value.replace(/[\s·•_\-/()（）]/g, '').toLowerCase();
}

function resolveProjectName(rawValue: string | null | undefined): ProjectContextValue {
  if (!rawValue) return 'all';
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed === 'all') return 'all';

  const sharedMatch = SHARED_RWA_ASSETS.find((asset) =>
    asset.id === trimmed ||
    asset.code === trimmed ||
    asset.name === trimmed ||
    normalizeProjectKey(asset.name) === normalizeProjectKey(trimmed),
  );
  if (sharedMatch) return sharedMatch.name;

  const storedProducts = getStoredProducts();
  const productMatch = storedProducts.find((product) =>
    product.id === trimmed ||
    product.code === trimmed ||
    product.name === trimmed ||
    normalizeProjectKey(product.name) === normalizeProjectKey(trimmed),
  );
  if (productMatch) return productMatch.name;

  return trimmed;
}

function normalize(value: string | null | undefined): ProjectContextValue {
  return resolveProjectName(value);
}

export function useIntermediaryProjectContext() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlValue = useMemo(() => normalize(searchParams.get(PARAM_KEY)), [searchParams]);
  const [value, setValue] = useState<ProjectContextValue>(urlValue);

  // Init from URL first; if URL absent, fall back to localStorage and write back to URL (so cross-page navigation keeps it).
  useEffect(() => {
    // URL wins when present.
    if (urlValue !== 'all') {
      setValue(urlValue);
      try {
        localStorage.setItem(STORAGE_KEY, urlValue);
      } catch {}
      return;
    }

    // URL is "all" (no param). Try cached context.
    try {
      const cached = normalize(localStorage.getItem(STORAGE_KEY) || null);
      if (cached !== 'all') {
        setValue(cached);
        const sp = new URLSearchParams(searchParams.toString());
        sp.set(PARAM_KEY, cached);
        router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
      } else {
        setValue('all');
      }
    } catch {
      setValue('all');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlValue, pathname, router]);

  const setProjectContext = useCallback((next: ProjectContextValue) => {
    const normalized = normalize(next === 'all' ? null : next);
    setValue(normalized);

    try {
      if (normalized === 'all') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, normalized);
    } catch {}

    const sp = new URLSearchParams(searchParams.toString());
    if (normalized === 'all') sp.delete(PARAM_KEY);
    else sp.set(PARAM_KEY, normalized);

    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  const buildHref = useCallback((targetPath: string, overrides?: { project?: ProjectContextValue }) => {
    const project = normalize(overrides?.project ?? value);
    const sp = new URLSearchParams(searchParams.toString());
    if (project !== 'all') sp.set(PARAM_KEY, project);
    else sp.delete(PARAM_KEY);
    const qs = sp.toString();
    return qs ? `${targetPath}?${qs}` : targetPath;
  }, [searchParams, value]);

  return {
    project: value,
    setProject: setProjectContext,
    buildHref,
  };
}
