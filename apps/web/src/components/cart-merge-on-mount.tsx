'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function CartMergeOnMount() {
  const router = useRouter();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    void (async () => {
      try {
        const res = await fetch('/api/cart', { method: 'POST' });
        if (res.ok) {
          // Refresh so server-rendered cart reflects merged state; safe when merge was no-op.
          router.refresh();
        }
      } catch {
        // ignore
      }
    })();
  }, [router]);

  return null;
}
