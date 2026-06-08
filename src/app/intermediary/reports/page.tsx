'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

export default function IntermediaryReportsRedirectPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const project = searchParams.get('project');
    const target = project
      ? `/intermediary/files?project=${encodeURIComponent(project)}`
      : '/intermediary/files';
    router.replace(target);
  }, [router, searchParams]);

  return null;
}
