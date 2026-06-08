'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function IntermediaryIndexPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/intermediary/workbench');
  }, [router]);
  return null;
}
