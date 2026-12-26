/**
 * Meta pixel (dataset) for The Kerala Store.
 *
 * Dataset ID 2986980641671639, connected in Commerce Manager to catalogue
 * 1507757004890286. Catalogue item IDs are product slugs, so every event
 * that carries content_ids must use the slug for catalogue matching.
 *
 * The base pixel is loaded and initialised in src/app/layout.tsx
 * (beforeInteractive), which also fires the first PageView. This module is
 * only for firing standard events from client components.
 */

export const META_PIXEL_ID = '2986980641671639';

export type MetaContent = {
  id: string;
  quantity?: number;
  item_price?: number;
};

export type MetaEventParams = {
  content_ids?: string[];
  contents?: MetaContent[];
  content_type?: 'product';
  content_name?: string;
  content_category?: string;
  value?: number;
  currency?: 'INR';
  num_items?: number;
  search_string?: string;
};

type Fbq = (
  command: 'track' | 'trackCustom' | 'init',
  event: string,
  params?: MetaEventParams,
  options?: { eventID?: string },
) => void;

declare global {
  interface Window {
    fbq?: Fbq;
    /** Set by the base snippet in layout.tsx once fbq('init', ...) ran. */
    __keralaPixelInit?: boolean;
  }
}

/** Fire a standard Meta event. No-op on the server or if the pixel is absent. */
export function trackMetaEvent(
  event: string,
  params?: MetaEventParams,
  options?: { eventID?: string },
) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  window.fbq('track', event, params, options);
}

/** Initialise the pixel if the base snippet skipped it (e.g. landed on /manage first). */
export function ensureMetaPixelInit() {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  if (window.__keralaPixelInit) return;
  window.fbq('init', META_PIXEL_ID);
  window.__keralaPixelInit = true;
}
