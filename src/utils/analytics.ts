export type AnalyticsEventName =
  | 'view_item'
  | 'add_to_cart'
  | 'wishlist_add'
  | 'view_cart'
  | 'begin_checkout'
  | 'add_shipping_info'
  | 'payment_initiated'
  | 'payment_success'
  | 'payment_expired'
  | 'promo_banner_click'
  | 'blog_view';

const PII_KEYS = new Set([
  'name',
  'fullName',
  'customerName',
  'phone',
  'customerPhone',
  'whatsapp',
  'email',
  'address',
  'streetAddress',
  'password',
]);

/**
 * Strips any PII fields before transmitting funnel events (R21.3).
 */
export function sanitizeAnalyticsPayload(
  payload?: Record<string, string | number | boolean | undefined>
): Record<string, string | number | boolean> {
  if (!payload) return {};
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (PII_KEYS.has(key) || value === undefined) continue;
    clean[key] = value;
  }
  return clean;
}

export function track(
  event: AnalyticsEventName,
  payload?: Record<string, string | number | boolean | undefined>
): void {
  if (typeof window === 'undefined') return;
  const body = JSON.stringify({
    event,
    payload: sanitizeAnalyticsPayload(payload),
    timestamp: new Date().toISOString(),
  });

  try {
    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      // Analytics is non-blocking and silent on offline state
    });
  } catch {
    // Ignore storage/network restrictions
  }
}
