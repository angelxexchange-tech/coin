'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function TeamPerformancePage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/admin/agents');
  }, [router]);
  return null;
}
