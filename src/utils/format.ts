import { reviewSummary } from './reviews.js';
import type {
  AppliedBundleSummary,
  Bundle,
  LocalCartItem,
  OccasionTag,
  Product,
  SiteSettings,
} from '../types/fazch.js';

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
  bundleDiscount: number;
  discountedSubtotal: number;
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
  bundleDiscount?: number;
  shippingCost: number | null;
  freeShippingThreshold: number;
  freeShippingEnabled: boolean;
}): OrderTotalCalculation {
  const subtotal = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.unitPrice)) * Math.max(0, Math.floor(item.qty)),
    0
  );
  const bundleDiscount = Math.min(subtotal, Math.max(0, Math.round(params.bundleDiscount ?? 0)));
  const discountedSubtotal = Math.max(0, subtotal - bundleDiscount);
  const rawShipping = params.shippingCost !== null ? Math.max(0, Math.round(params.shippingCost)) : 0;
  const freeShippingApplied =
    params.freeShippingEnabled &&
    params.freeShippingThreshold > 0 &&
    discountedSubtotal >= params.freeShippingThreshold &&
    params.shippingCost !== null;
  const effectiveShippingCost = freeShippingApplied ? 0 : rawShipping;
  const total = discountedSubtotal + effectiveShippingCost;

  return {
    subtotal,
    bundleDiscount,
    discountedSubtotal,
    shippingCost: rawShipping,
    effectiveShippingCost,
    freeShippingApplied,
    total,
  };
}

export interface BundlePricingSummary {
  normalTotal: number;
  finalPrice: number;
  savings: number;
  discountPct: number;
}

/**
 * Computes normal price, package price, and Rp savings for a Bundle (R5.3).
 */
export function computeBundlePricingSummary(bundle: Bundle, products: Product[]): BundlePricingSummary {
  let normalTotal = 0;
  for (const item of bundle.items) {
    const product = products.find((p) => p.id === item.productId);
    if (product) {
      normalTotal += product.basePrice * Math.max(1, item.qty);
    }
  }
  if (normalTotal <= 0) {
    return { normalTotal: 0, finalPrice: 0, savings: 0, discountPct: 0 };
  }

  let finalPrice = normalTotal;
  if (bundle.bundlePrice !== null && bundle.bundlePrice > 0 && bundle.bundlePrice < normalTotal) {
    finalPrice = Math.round(bundle.bundlePrice);
  } else if (bundle.discountPercent !== null && bundle.discountPercent > 0) {
    const pct = Math.min(80, Math.max(1, bundle.discountPercent));
    finalPrice = Math.round(normalTotal * (1 - pct / 100));
  }

  const savings = Math.max(0, normalTotal - finalPrice);
  const discountPct = normalTotal > 0 ? Math.round((savings / normalTotal) * 100) : 0;
  return { normalTotal, finalPrice, savings, discountPct };
}

/**
 * Server & client shared deterministic bundle discount calculator (R5.3, R19.6).
 * Matches active bundles greedily against cart product quantities without trusting client prices.
 */
export function calculateBundleDiscounts(params: {
  items: Array<{ productId: string; unitPrice: number; qty: number }>;
  bundles: Bundle[];
}): { bundleDiscount: number; appliedBundles: AppliedBundleSummary[] } {
  const activeBundles = params.bundles
    .filter((b) => b.isActive && b.items.length > 0)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (activeBundles.length === 0 || params.items.length === 0) {
    return { bundleDiscount: 0, appliedBundles: [] };
  }

  // Build mutable pool of unit prices per productId
  const unitPool = new Map<string, number[]>();
  for (const item of params.items) {
    if (item.qty <= 0) continue;
    const list = unitPool.get(item.productId) ?? [];
    for (let i = 0; i < item.qty; i += 1) {
      list.push(Math.max(0, Math.round(item.unitPrice)));
    }
    list.sort((a, b) => b - a);
    unitPool.set(item.productId, list);
  }

  const appliedBundles: AppliedBundleSummary[] = [];
  let totalDiscount = 0;

  for (const bundle of activeBundles) {
    // Aggregate required quantities per productId in this bundle
    const reqCounts = new Map<string, number>();
    for (const bi of bundle.items) {
      reqCounts.set(bi.productId, (reqCounts.get(bi.productId) ?? 0) + Math.max(1, bi.qty));
    }

    let applications = 0;
    let bundleSavingsTotal = 0;

    while (true) {
      let canApply = true;
      for (const [pid, need] of reqCounts.entries()) {
        if ((unitPool.get(pid)?.length ?? 0) < need) {
          canApply = false;
          break;
        }
      }
      if (!canApply) break;

      let normalSetSum = 0;
      for (const [pid, need] of reqCounts.entries()) {
        const pool = unitPool.get(pid)!;
        for (let i = 0; i < need; i += 1) {
          normalSetSum += pool.shift() ?? 0;
        }
      }

      let singleSavings = 0;
      if (bundle.bundlePrice !== null && bundle.bundlePrice > 0 && bundle.bundlePrice < normalSetSum) {
        singleSavings = Math.max(0, normalSetSum - Math.round(bundle.bundlePrice));
      } else if (bundle.discountPercent !== null && bundle.discountPercent > 0) {
        const pct = Math.min(80, Math.max(1, bundle.discountPercent));
        singleSavings = Math.round((normalSetSum * pct) / 100);
      }

      if (singleSavings <= 0) break;
      applications += 1;
      bundleSavingsTotal += singleSavings;
    }

    if (applications > 0 && bundleSavingsTotal > 0) {
      totalDiscount += bundleSavingsTotal;
      appliedBundles.push({
        bundleId: bundle.id,
        title: bundle.title,
        discountAmount: bundleSavingsTotal,
        applications,
      });
    }
  }

  return { bundleDiscount: totalDiscount, appliedBundles };
}

export const OCCASION_LABELS: Record<OccasionTag, string> = {
  harian: 'Harian',
  shalat: 'Shalat & Kajian',
  formal: 'Formal / Hari Raya',
  couple: 'Ayah & Anak',
};

export function filterProductsByOccasion(products: Product[], occasion: OccasionTag): Product[] {
  return products.filter((p) => p.isActive && Array.isArray(p.occasions) && p.occasions.includes(occasion));
}

export function resolveAnnouncementText(settings: SiteSettings): string {
  const custom = settings.announcementText?.trim();
  if (custom) return custom;
  if (settings.freeShippingEnabled && settings.freeShippingThreshold > 0) {
    return `Gratis Ongkir seluruh Indonesia untuk belanja mulai ${formatRupiah(settings.freeShippingThreshold)} · Dikirim dalam 24 Jam`;
  }
  return 'Koleksi Busana Muslim Pria & Anak FAZCH · Dikirim dalam 24 Jam';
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
    if (item.qty > 0) map.set(item.variantId, Math.max(map.get(item.variantId) ?? 0, item.qty));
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
  const { avg, count } = reviewSummary(product.reviews ?? []);
  return { avg, count };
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

const EMBED_MAP_HOSTS = new Set([
  'google.com',
  'www.google.com',
  'maps.google.com',
  'maps.google.co.id',
  'www.google.co.id',
]);

const SHORT_MAP_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl']);

function parseGoogleMapsUrl(raw: string): { url: URL; kind: 'full' | 'short' } | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (EMBED_MAP_HOSTS.has(host)) {
      if (host === 'google.com' || host === 'www.google.com' || host === 'www.google.co.id') {
        if (!parsed.pathname.startsWith('/maps')) return null;
      }
      return { url: parsed, kind: 'full' };
    }
    if (SHORT_MAP_HOSTS.has(host)) {
      if (host === 'goo.gl' && !parsed.pathname.startsWith('/maps')) return null;
      if (host === 'maps.app.goo.gl' && (!parsed.pathname || parsed.pathname === '/')) return null;
      return { url: parsed, kind: 'short' };
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidContactMapUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return parseGoogleMapsUrl(trimmed) !== null;
}

export function resolveContactMapEmbed(
  contactMapUrl?: string,
  contactAddress?: string
): { embedUrl: string | null; openUrl: string | null; isInvalidUrl: boolean } {
  const rawUrl = (contactMapUrl ?? '').trim();
  const address = (contactAddress ?? '').trim();
  const addressLink = address ? `https://maps.google.com/?q=${encodeURIComponent(address)}` : null;
  const addressEmbed = address
    ? `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`
    : null;

  if (!rawUrl) {
    return {
      embedUrl: addressEmbed,
      openUrl: addressLink,
      isInvalidUrl: false,
    };
  }

  const parsed = parseGoogleMapsUrl(rawUrl);
  if (!parsed) {
    return {
      embedUrl: null,
      openUrl: addressLink,
      isInvalidUrl: true,
    };
  }

  if (parsed.kind === 'short') {
    return {
      embedUrl: addressEmbed,
      openUrl: parsed.url.toString(),
      isInvalidUrl: false,
    };
  }

  const { url } = parsed;
  if (url.pathname.startsWith('/maps/embed') || url.searchParams.get('output') === 'embed') {
    return {
      embedUrl: url.toString(),
      openUrl: addressLink ?? url.toString(),
      isInvalidUrl: false,
    };
  }

  const coordMatch = url.pathname.match(/@(-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?)/);
  const placeMatch = url.pathname.match(/\/maps\/place\/([^/]+)/);
  let decodedPlace = '';
  if (placeMatch) {
    try {
      decodedPlace = decodeURIComponent(placeMatch[1]).replace(/\+/g, ' ').trim();
    } catch {
      decodedPlace = '';
    }
  }
  const query =
    url.searchParams.get('q')?.trim() ||
    url.searchParams.get('query')?.trim() ||
    url.searchParams.get('destination')?.trim() ||
    url.searchParams.get('ll')?.trim() ||
    coordMatch?.[1] ||
    decodedPlace ||
    address;

  return {
    embedUrl: query ? `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed` : null,
    openUrl: url.toString(),
    isInvalidUrl: false,
  };
}
