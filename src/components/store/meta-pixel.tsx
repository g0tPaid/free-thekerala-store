'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ensureMetaPixelInit,
  trackMetaEvent,
  type MetaContent,
} from '@/lib/meta-pixel';

/**
 * Fires PageView on client-side route changes. The first PageView is fired
 * by the base snippet in src/app/layout.tsx, so the initial path is skipped
 * here to avoid double-counting.
 */
export function MetaPixelRouteTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/manage')) return;
    const query = searchParams?.toString();
    const path = query ? `${pathname}?${query}` : pathname;

    if (lastPath.current === null) {
      lastPath.current = path;
      // If the visitor landed on /manage first, the base snippet skipped
      // init + PageView; do both now that they are on the storefront.
      if (typeof window !== 'undefined' && !window.__keralaPixelInit) {
        ensureMetaPixelInit();
        trackMetaEvent('PageView');
      }
      return;
    }
    if (lastPath.current === path) return;
    lastPath.current = path;
    ensureMetaPixelInit();
    trackMetaEvent('PageView');
  }, [pathname, searchParams]);

  return null;
}

type MetaPurchaseProps = {
  /** Stable order identifier, used for event dedup and the refresh guard. */
  orderId: string;
  value: number;
  contents: MetaContent[];
};

/**
 * Fires Purchase once for a confirmed paid order. The localStorage guard
 * stops a refresh of the confirmation page counting the order twice.
 */
export function MetaPurchase({ orderId, value, contents }: MetaPurchaseProps) {
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current || !orderId) return;
    fired.current = true;
    const key = `meta-purchase-${orderId}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, '1');
    } catch {
      // Storage unavailable; still fire once for this mount.
    }
    ensureMetaPixelInit();
    trackMetaEvent(
      'Purchase',
      {
        content_ids: contents.map((item) => item.id),
        contents,
        content_type: 'product',
        value,
        currency: 'INR',
        num_items: contents.reduce((sum, item) => sum + (item.quantity ?? 1), 0),
      },
      { eventID: orderId },
    );
  }, [orderId, value, contents]);

  return null;
}
