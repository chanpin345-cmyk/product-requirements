'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function IntermediaryIndexPage() {
  const router = useRouter();
  useEffect(() => {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    router.replace(`/intermediary/workbench${search}`);
  }, [router]);
  return null;
}
