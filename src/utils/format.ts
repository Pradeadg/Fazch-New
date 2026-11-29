import type { LocalCartItem, Product } from '../types/fazch';

/**
 * Formats integer IDR into exact FAZCH standard: "Rp 125.000" (R17.7).
 */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negative ? '-' : ''}Rp ${formatted}`;
}

/**
 * Normalizes Indonesian WhatsApp numbers (08..., +628..., 628...) to local "08..." format (R10.7).
 */
export function normalizeWhatsapp(input: string): string {
  const digits = input.replace(/[^\d+]/g, '').trim();
  if (digits.startsWith('+62')) {
    return `0${digits.slice(3).replace(/\D/g, '')}`;
  }
  if (digits.startsWith('62')) {
    return `0${digits.slice(2).replace(/\D/g, '')}`;
  }
  return digits.replace(/\D/g, '');
}

/**
 * Validates Indonesian mobile/WhatsApp number: 10-13 digits starting with 08 after normalization (R10.7).
 */
export function isValidWhatsapp(input: string): boolean {
  const normalized = normalizeWhatsapp(input);
  return /^08\d{8,11}$/.test(normalized);
}

export interface FreeShippingProgress {
  enabled: boolean;
  threshold: number;
  remaining: number;
  reached: boolean;
  percent: number;
}

export function computeFreeShippingProgress(
  subtotal: number,
  threshold: number,
  enabled: boolean
): FreeShippingProgress {
  if (!enabled || threshold <= 0) {
    return {
      enabled: false,
      threshold: 0,
      remaining: 0,
      reached: false,
      percent: 0,
    };
  }
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  const remaining = Math.max(0, threshold - safeSubtotal);
  const reached = safeSubtotal >= threshold;
  const percent = Math.min(100, Math.round((safeSubtotal / threshold) * 100));
  return {
    enabled: true,
    threshold,
    remaining,
    reached,
    percent,
  };
}

export interface OrderTotalCalculation {
  subtotal: number;
  shippingCost: number;
  effectiveShippingCost: number;
  freeShippingApplied: boolean;
  total: number;
}

/**
 * Single source of truth for cart & checkout total calculation (R9.10, R19.6).
 */
export function calculateOrderTotals(params: {
  items: Array<{ unitPrice: number; qty: number }>;
  shippingCost: number | null;
  freeShippingThreshold: number;
  freeShippingEnabled: boolean;
}): OrderTotalCalculation {
  const subtotal = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.unitPrice)) * Math.max(0, Math.floor(item.qty)),
    0
  );
  const rawShipping = params.shippingCost !== null ? Math.max(0, Math.round(params.shippingCost)) : 0;
  const freeShippingApplied =
    params.freeShippingEnabled &&
    params.freeShippingThreshold > 0 &&
    subtotal >= params.freeShippingThreshold &&
    params.shippingCost !== null;
  const effectiveShippingCost = freeShippingApplied ? 0 : rawShipping;
  const total = subtotal + effectiveShippingCost;

  return {
    subtotal,
    shippingCost: rawShipping,
    effectiveShippingCost,
    freeShippingApplied,
    total,
  };
}

/**
 * Recommendation ranking (R5):
 * 1. Exclude items already in cart (R5.5) and optional currentProductId (R5.4).
 * 2. Prioritize products sharing category with most recent viewed products (R5.2).
 * 3. Fallback to highest soldCount bestsellers (R5.3).
 */
export function selectRecommendations(params: {
  products: Product[];
  recentIds: string[];
  cartProductIds: string[];
  excludeProductId?: string;
  preferredCategorySlug?: string;
  max?: number;
}): Product[] {
  const max = params.max ?? 6;
  const excluded = new Set(params.cartProductIds);
  if (params.excludeProductId) {
    excluded.add(params.excludeProductId);
  }

  const activeProducts = params.products.filter((p) => {
    if (!p.isActive || excluded.has(p.id)) return false;
    const totalAvailable = p.variants.reduce((sum, v) => sum + Math.max(0, v.stock - v.reserved), 0);
    return totalAvailable > 0;
  });

  const preferredCategories = new Set<string>();
  if (params.preferredCategorySlug) {
    preferredCategories.add(params.preferredCategorySlug);
  } else {
    for (const recentId of params.recentIds.slice(0, 3)) {
      const found = params.products.find((p) => p.id === recentId);
      if (found) preferredCategories.add(found.categorySlug);
    }
  }

  const prioritized = activeProducts.filter((p) => preferredCategories.has(p.categorySlug));
  const others = activeProducts.filter((p) => !preferredCategories.has(p.categorySlug));

  const byPopularity = (a: Product, b: Product) => b.soldCount - a.soldCount;
  prioritized.sort(byPopularity);
  others.sort(byPopularity);

  return [...prioritized, ...others].slice(0, max);
}

/**
 * Cart quick add-on recommendations (R5.6):
 * Prioritize affordable products (not already in cart) that help close the free-shipping gap.
 */
export function selectCartAddons(params: {
  products: Product[];
  cartProductIds: string[];
  remainingForFreeShipping: number;
  max?: number;
}): Product[] {
  const max = params.max ?? 2;
  const inCart = new Set(params.cartProductIds);
  const candidates = params.products.filter((p) => {
    if (!p.isActive || inCart.has(p.id)) return false;
    return p.variants.some((v) => v.stock - v.reserved > 0);
  });

  const target = params.remainingForFreeShipping > 0 ? params.remainingForFreeShipping : 100000;
  return [...candidates]
    .sort((a, b) => {
      const aDiff = Math.abs(a.basePrice - target);
      const bDiff = Math.abs(b.basePrice - target);
      if (a.basePrice <= 150000 && b.basePrice > 150000) return -1;
      if (b.basePrice <= 150000 && a.basePrice > 150000) return 1;
      return aDiff - bDiff || a.basePrice - b.basePrice;
    })
    .slice(0, max);
}

/**
 * Merges local guest cart with account cart on login without duplicating variants (design §8 / R14.5).
 * Takes the higher quantity for overlapping variants.
 */
export function mergeLocalAndServerCart(
  localItems: LocalCartItem[],
  serverItems: LocalCartItem[]
): LocalCartItem[] {
  const map = new Map<string, number>();
  for (const item of serverItems) {
    if (item.qty > 0) map.set(item.variantId, item.qty);
  }
  for (const item of localItems) {
    if (item.qty <= 0) continue;
    const prev = map.get(item.variantId) ?? 0;
    map.set(item.variantId, Math.max(prev, item.qty));
  }
  return Array.from(map.entries()).map(([variantId, qty]) => ({ variantId, qty }));
}

export function mergeLocalAndServerWishlist(localIds: string[], serverIds: string[]): string[] {
  return Array.from(new Set([...serverIds, ...localIds]));
}

export interface VersionedEnvelope<T> {
  version: number;
  updatedAt: string;
  data: T;
}

/**
 * Parses and validates versioned localStorage payload (R11.8).
 * Discards corrupted or mismatched-version entries safely without throwing.
 */
export function parseVersionedPayload<T>(
  raw: string | null,
  expectedVersion: number,
  fallback: T
): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<VersionedEnvelope<T>>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      parsed.version !== expectedVersion ||
      parsed.data === undefined
    ) {
      return fallback;
    }
    return parsed.data;
  } catch {
    return fallback;
  }
}

export function getProductAvailableStock(product: Product): number {
  return product.variants.reduce((sum, v) => sum + Math.max(0, v.stock - v.reserved), 0);
}

export function getProductAverageRating(product: Product): { avg: number; count: number } {
  if (!product.reviews || product.reviews.length === 0) {
    return { avg: 0, count: 0 };
  }
  const total = product.reviews.reduce((sum, r) => sum + r.rating, 0);
  return {
    avg: Number((total / product.reviews.length).toFixed(1)),
    count: product.reviews.length,
  };
}

export function formatDateIndo(isoString: string, includeTime = false): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const opts: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  };
  return new Intl.DateTimeFormat('id-ID', opts).format(date);
}

export function estimateReadTime(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

export function recommendSizeFromFit(heightCm: number, weightKg: number, isKids: boolean): string {
  if (isKids) {
    if (heightCm < 110 || weightKg < 18) return '4T';
    if (heightCm < 125 || weightKg < 24) return '6T';
    if (heightCm < 138 || weightKg < 31) return '8T';
    return '10T';
  }
  const score = heightCm * 0.45 + weightKg * 1.15;
  if (score < 142) return 'S';
  if (score < 156) return 'M';
  if (score < 171) return 'L';
  return 'XL';
}
