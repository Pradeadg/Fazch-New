import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  Banner,
  BlogPost,
  Bundle,
  Category,
  FaqItem,
  LookbookItem,
  Order,
  OrderEvent,
  OrderItemSnapshot,
  Product,
  ProductImage,
  ProductVariant,
  Review,
  SiteSettings,
  SizeChart,
  UserAddress,
} from '../types/fazch.js';
import { createSeedSettings, DEFAULT_MATERIAL_HIGHLIGHT } from './seedData.js';
import type { AnalyticsRecord, DatabaseState, StoredUser } from './store.js';

export interface SupabaseConfig {
  url: string;
  key: string;
  isServiceRole: boolean;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  } catch {
    return null;
  }
  if (serviceKey) return { url, key: serviceKey, isServiceRole: true };
  if (anonKey) return { url, key: anonKey, isServiceRole: false };
  return null;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.key}`;
  if (!cachedClient || cachedConfigKey !== key) {
    try {
      cachedClient = createClient(cfg.url, cfg.key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      cachedConfigKey = key;
    } catch (err) {
      console.warn('[FAZCH][Supabase] Failed to initialize client, falling back to local store:', err);
      return null;
    }
  }
  return cachedClient;
}

function normalizeAssetUrl(url: string | null | undefined): string {
  const value = (url || '').trim();
  if (value.startsWith('/src/assets/images/')) {
    return value.replace('/src/assets/images/', '/assets/images/');
  }
  return value;
}

function diffById<T>(
  prev: T[],
  next: T[],
  getId: (item: T) => string
): { upserts: T[]; deletedIds: string[] } {
  const prevMap = new Map<string, string>();
  for (const item of prev) {
    prevMap.set(getId(item), JSON.stringify(item));
  }
  const nextIds = new Set<string>();
  const upserts: T[] = [];
  for (const item of next) {
    const id = getId(item);
    nextIds.add(id);
    const prevJson = prevMap.get(id);
    if (prevJson === undefined || prevJson !== JSON.stringify(item)) {
      upserts.push(item);
    }
  }
  const deletedIds: string[] = [];
  for (const item of prev) {
    const id = getId(item);
    if (!nextIds.has(id)) deletedIds.push(id);
  }
  return { upserts, deletedIds };
}

export async function loadStateFromSupabase(client: SupabaseClient, options: { separateAuth?: boolean; strict?: boolean } = {}): Promise<DatabaseState | null> {
  const { separateAuth = false, strict = false } = options;
  const settingsQuery = client.from('site_settings').select('*');
  const excluded = { data: [], error: null };
  const [
    categoriesRes,
    productsRes,
    imagesRes,
    variantsRes,
    reviewsRes,
    sizeChartsRes,
    bannersRes,
    bundlesRes,
    lookbooksRes,
    postsRes,
    faqsRes,
    settingsRes,
    ordersRes,
    orderItemsRes,
    orderEventsRes,
    paymentEventsRes,
    profilesRes,
    addressesRes,
    wishlistsRes,
    analyticsRes,
    newsletterRes,
  ] = await Promise.all([
    client.from('categories').select('*').order('sort_order', { ascending: true }),
    client.from('products').select('*').order('created_at', { ascending: false }),
    client.from('product_images').select('*').order('sort_order', { ascending: true }),
    client.from('product_variants').select('*'),
    client.from('reviews').select('*').order('created_at', { ascending: false }),
    client.from('size_charts').select('*'),
    client.from('banners').select('*').order('sort_order', { ascending: true }),
    client.from('bundles').select('*').order('sort_order', { ascending: true }),
    client.from('lookbooks').select('*').order('sort_order', { ascending: true }),
    client.from('posts').select('*').order('published_at', { ascending: false }),
    client.from('faqs').select('*').order('sort_order', { ascending: true }),
    separateAuth ? settingsQuery.neq('key', 'admin_credential') : settingsQuery,
    client.from('orders').select('*').order('created_at', { ascending: false }),
    client.from('order_items').select('*'),
    client.from('order_events').select('*').order('created_at', { ascending: true }),
    client.from('payment_events').select('idempotency_key'),
    separateAuth ? excluded : client.from('profiles').select('*').order('created_at', { ascending: true }),
    separateAuth ? excluded : client.from('addresses').select('*'),
    separateAuth ? excluded : client.from('wishlists').select('*'),
    client.from('analytics_events').select('*').order('created_at', { ascending: true }).limit(2000),
    client.from('newsletter_subscribers').select('*').order('created_at', { ascending: true }),
  ]);

  if (strict && [categoriesRes, productsRes, imagesRes, variantsRes, reviewsRes, sizeChartsRes, bannersRes,
    bundlesRes, lookbooksRes, postsRes, faqsRes, settingsRes, ordersRes, orderItemsRes, orderEventsRes,
    paymentEventsRes, analyticsRes, newsletterRes].some(({ error }) => error)) return null;

  if (categoriesRes.error || productsRes.error || settingsRes.error) {
    const err = categoriesRes.error || productsRes.error || settingsRes.error;
    console.warn('[FAZCH][Supabase] Fallback to local store — query failed:', err?.message);
    return null;
  }

  const catRows = categoriesRes.data ?? [];
  const prodRows = productsRes.data ?? [];
  const bannerRows = bannersRes.data ?? [];
  const settingRows = settingsRes.data ?? [];

  // If the schema exists but hasn't been seeded yet, fall back to seed data in memory
  if (catRows.length === 0 && prodRows.length === 0 && bannerRows.length === 0 && settingRows.length === 0) {
    return null;
  }

  const imagesByProduct = new Map<string, ProductImage[]>();
  for (const row of imagesRes.data ?? []) {
    const list = imagesByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      url: normalizeAssetUrl(row.url),
      alt: row.alt ?? '',
      sortOrder: row.sort_order ?? 0,
    });
    imagesByProduct.set(row.product_id, list);
  }

  const variantsByProduct = new Map<string, ProductVariant[]>();
  for (const row of variantsRes.data ?? []) {
    const list = variantsByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      productId: row.product_id,
      colorName: row.color_name,
      colorHex: row.color_hex,
      size: row.size,
      sku: row.sku,
      price: row.price ?? null,
      stock: row.stock ?? 0,
      reserved: row.reserved ?? 0,
    });
    variantsByProduct.set(row.product_id, list);
  }

  const reviewsByProduct = new Map<string, Review[]>();
  for (const row of reviewsRes.data ?? []) {
    if (row.status !== 'published') continue;
    const list = reviewsByProduct.get(row.product_id) ?? [];
    list.push({
      id: row.id,
      productId: row.product_id,
      authorName: row.author_name || 'Pembeli FAZCH',
      verified: Boolean(row.verified),
      rating: row.rating,
      body: row.body,
      variantLabel: row.variant_label ?? '',
      createdAt: row.created_at,
    });
    reviewsByProduct.set(row.product_id, list);
  }

  const categories: Category[] = catRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? '',
    imageUrl: normalizeAssetUrl(row.image_url),
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false,
  }));

  const catSlugById = new Map(categories.map((c) => [c.id, c.slug]));

  const products: Product[] = prodRows.map((row) => ({
    id: row.id,
    categoryId: row.category_id ?? '',
    categorySlug: row.category_slug || catSlugById.get(row.category_id) || 'muslim-pria',
    slug: row.slug,
    name: row.name,
    collectionLabel: row.collection_label ?? '',
    description: row.description ?? '',
    material: row.material ?? '',
    care: row.care ?? '',
    ...(row.model_note ? { modelNote: row.model_note } : {}),
    basePrice: row.base_price,
    comparePrice: row.compare_price ?? null,
    weightGrams: row.weight_grams ?? 300,
    occasions: Array.isArray(row.occasions) && row.occasions.length > 0 ? row.occasions : ['harian'],
    soldCount: row.sold_count ?? 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
    images: imagesByProduct.get(row.id) ?? [],
    variants: variantsByProduct.get(row.id) ?? [],
    reviews: reviewsByProduct.get(row.id) ?? [],
  }));

  const sizeCharts: SizeChart[] = (sizeChartsRes.data ?? []).map((row) => ({
    id: row.id,
    categorySlug: row.category_slug || catSlugById.get(row.category_id) || 'muslim-pria',
    title: row.title,
    note: row.note ?? '',
    rows: Array.isArray(row.rows) ? row.rows : [],
  }));

  const banners: Banner[] = bannerRows.map((row) => ({
    id: row.id,
    slot: row.slot ?? 'promo',
    eyebrow: row.eyebrow ?? '',
    title: row.title,
    subtitle: row.subtitle ?? '',
    imageUrl: normalizeAssetUrl(row.image_url),
    ...(row.video_url ? { videoUrl: row.video_url } : {}),
    ctaLabel: row.cta_label ?? '',
    ctaUrl: row.cta_url ?? '/katalog',
    metadata: row.metadata ?? {},
    startsAt: row.starts_at ?? '2026-01-01T00:00:00.000Z',
    endsAt: row.ends_at ?? '',
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false,
  }));

  const bundles: Bundle[] = (bundlesRes.data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle ?? '',
    description: row.description ?? '',
    imageUrl: normalizeAssetUrl(row.image_url),
    items: Array.isArray(row.items) ? row.items : [],
    discountPercent: row.discount_percent ?? null,
    bundlePrice: row.bundle_price ?? null,
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
  }));

  const lookbooks: LookbookItem[] = (lookbooksRes.data ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    caption: row.caption ?? '',
    imageUrl: normalizeAssetUrl(row.image_url),
    ...(row.video_url ? { videoUrl: row.video_url } : {}),
    productIds: Array.isArray(row.product_ids) ? row.product_ids : [],
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false,
    createdAt: row.created_at,
  }));

  const posts: BlogPost[] = (postsRes.data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? '',
    bodyMd: row.body_md ?? '',
    coverUrl: normalizeAssetUrl(row.cover_url),
    category: row.category ?? '',
    status: row.status ?? 'draft',
    publishedAt: row.published_at ?? row.created_at,
    metaTitle: row.meta_title ?? '',
    metaDesc: row.meta_desc ?? '',
    relatedProductSlugs: Array.isArray(row.related_product_slugs) ? row.related_product_slugs : [],
  }));

  const faqs: FaqItem[] = (faqsRes.data ?? []).map((row) => ({
    id: row.id,
    question: row.question,
    answer: row.answer,
    sortOrder: row.sort_order ?? 0,
    isActive: row.is_active !== false,
  }));

  const defaultSettings = createSeedSettings();
  const settingMap = new Map<string, Record<string, unknown>>(
    settingRows.map((r) => [r.key, (r.value ?? {}) as Record<string, unknown>])
  );
  const freeShipping = settingMap.get('free_shipping') ?? {};
  const announcement = settingMap.get('announcement') ?? {};
  const materialHighlightRaw = settingMap.get('material_highlight');
  const exchangePolicy = settingMap.get('exchange_policy') ?? {};
  const contact = settingMap.get('contact') ?? {};
  const shippingProvider = settingMap.get('shipping_provider') ?? {};
  const adminCredential = settingMap.get('admin_credential');

  const settings: SiteSettings = {
    freeShippingThreshold:
      typeof freeShipping.threshold === 'number'
        ? freeShipping.threshold
        : defaultSettings.freeShippingThreshold,
    freeShippingEnabled:
      typeof freeShipping.enabled === 'boolean'
        ? freeShipping.enabled
        : defaultSettings.freeShippingEnabled,
    announcementText:
      typeof announcement.announcementText === 'string'
        ? announcement.announcementText
        : defaultSettings.announcementText,
    materialHighlight: materialHighlightRaw
      ? {
          ...DEFAULT_MATERIAL_HIGHLIGHT,
          ...(materialHighlightRaw as Partial<typeof DEFAULT_MATERIAL_HIGHLIGHT>),
          imageUrl: normalizeAssetUrl(
            (materialHighlightRaw.imageUrl as string | undefined) ?? DEFAULT_MATERIAL_HIGHLIGHT.imageUrl
          ),
        }
      : DEFAULT_MATERIAL_HIGHLIGHT,
    exchangePolicyEnabled:
      typeof exchangePolicy.enabled === 'boolean'
        ? exchangePolicy.enabled
        : defaultSettings.exchangePolicyEnabled,
    exchangePolicyDays:
      typeof exchangePolicy.days === 'number'
        ? exchangePolicy.days
        : defaultSettings.exchangePolicyDays,
    exchangePolicySummary:
      typeof exchangePolicy.summary === 'string'
        ? exchangePolicy.summary
        : defaultSettings.exchangePolicySummary,
    exchangePolicyTerms:
      typeof exchangePolicy.terms === 'string'
        ? exchangePolicy.terms
        : defaultSettings.exchangePolicyTerms,
    contactEmail:
      typeof contact.email === 'string' ? contact.email : defaultSettings.contactEmail,
    contactWhatsapp:
      typeof contact.whatsapp === 'string' ? contact.whatsapp : defaultSettings.contactWhatsapp,
    contactAddress:
      typeof contact.address === 'string' ? contact.address : defaultSettings.contactAddress,
    contactHours:
      typeof contact.hours === 'string' ? contact.hours : defaultSettings.contactHours,
    contactMapUrl:
      typeof contact.mapUrl === 'string' ? contact.mapUrl : defaultSettings.contactMapUrl,
    shippingProviderMode:
      (shippingProvider.mode as SiteSettings['shippingProviderMode']) ??
      defaultSettings.shippingProviderMode,
  };

  const itemsByOrder = new Map<string, OrderItemSnapshot[]>();
  for (const row of orderItemsRes.data ?? []) {
    const list = itemsByOrder.get(row.order_id) ?? [];
    list.push({
      variantId: row.variant_id ?? '',
      productId: row.product_id ?? '',
      productSlug: row.product_slug ?? '',
      nameSnapshot: row.name_snapshot,
      colorName: row.color_name ?? '',
      size: row.size ?? '',
      imageUrl: normalizeAssetUrl(row.image_url),
      priceSnapshot: row.price_snapshot,
      qty: row.qty,
    });
    itemsByOrder.set(row.order_id, list);
  }

  const eventsByOrder = new Map<string, OrderEvent[]>();
  for (const row of orderEventsRes.data ?? []) {
    const list = eventsByOrder.get(row.order_id) ?? [];
    list.push({
      id: row.id,
      status: row.status,
      title: row.title ?? '',
      note: row.note ?? '',
      createdAt: row.created_at,
    });
    eventsByOrder.set(row.order_id, list);
  }

  const orders: Order[] = (ordersRes.data ?? []).map((row) => ({
    id: row.id,
    orderNo: row.order_no,
    userId: row.user_id ?? null,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    shippingAddress: row.shipping_address ?? {
      areaCode: row.area_code ?? '',
      areaLabel: '',
      city: '',
      district: '',
      postalCode: '',
      streetAddress: '',
    },
    courier: row.courier,
    service: row.service,
    estimatedArrival: row.estimated_arrival ?? '',
    shippingCost: row.shipping_cost ?? 0,
    freeShippingApplied: Boolean(row.free_shipping_applied),
    bundleDiscount: row.bundle_discount ?? 0,
    appliedBundles: Array.isArray(row.applied_bundles) ? row.applied_bundles : [],
    subtotal: row.subtotal,
    total: row.total,
    status: row.status,
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    paymentCode: row.payment_code ?? '',
    midtransOrderId: row.midtrans_order_id,
    expiresAt: row.expires_at,
    trackingNo: row.tracking_no ?? null,
    createdAt: row.created_at,
    items: itemsByOrder.get(row.id) ?? [],
    events: eventsByOrder.get(row.id) ?? [],
  }));

  const addressesByUser = new Map<string, UserAddress[]>();
  for (const row of addressesRes.data ?? []) {
    const addrJson = (row.address ?? {}) as Partial<UserAddress>;
    const list = addressesByUser.get(row.user_id) ?? [];
    list.push({
      id: row.id,
      label: row.label,
      recipientName: row.recipient_name || addrJson.recipientName || '',
      phone: row.phone || addrJson.phone || '',
      areaCode: row.area_code || addrJson.areaCode || '',
      areaLabel: row.area_label || addrJson.areaLabel || '',
      city: row.city || addrJson.city || '',
      district: row.district || addrJson.district || '',
      postalCode: row.postal_code || addrJson.postalCode || '',
      streetAddress: row.street_address || addrJson.streetAddress || '',
      isDefault: Boolean(row.is_default),
    });
    addressesByUser.set(row.user_id, list);
  }

  const wishlistByUser = new Map<string, string[]>();
  for (const row of wishlistsRes.data ?? []) {
    const list = wishlistByUser.get(row.user_id) ?? [];
    list.push(row.product_id);
    wishlistByUser.set(row.user_id, list);
  }

  const users: StoredUser[] = (profilesRes.data ?? []).map((row) => ({
    id: row.id,
    email: row.email ?? '',
    fullName: row.full_name ?? '',
    phone: row.phone ?? '',
    avatarUrl: row.avatar_url ?? null,
    role: row.role === 'admin' ? 'admin' : 'user',
    passwordHash: row.password_hash ?? '',
    addresses: addressesByUser.get(row.id) ?? [],
    wishlistProductIds: wishlistByUser.get(row.id) ?? [],
    cartItems: Array.isArray(row.cart_items) ? row.cart_items : [],
    createdAt: row.created_at,
  }));

  const analytics: AnalyticsRecord[] = (analyticsRes.data ?? []).map((row) => ({
    event: row.event_name,
    payload: (row.payload ?? {}) as Record<string, string | number | boolean>,
    timestamp: row.created_at,
  }));

  const newsletterSubscribers = (newsletterRes.data ?? []).map((row) => ({
    email: row.email,
    createdAt: row.created_at,
  }));

  const processedWebhookKeys = (paymentEventsRes.data ?? [])
    .map((r) => r.idempotency_key)
    .filter((k): k is string => Boolean(k));

  return {
    categories,
    products,
    sizeCharts,
    banners,
    bundles,
    lookbooks,
    posts,
    faqs,
    settings,
    orders,
    users,
    adminCredentialHash:
      adminCredential && typeof adminCredential.hash === 'string' ? adminCredential.hash : null,
    newsletterSubscribers,
    analytics,
    processedWebhookKeys,
  };
}

function logSupabaseError(scope: string, error: { message: string } | null): void {
  if (error) {
    console.warn(`[FAZCH][Supabase] ${scope} failed:`, error.message);
  }
}

export async function syncStateToSupabase(
  client: SupabaseClient,
  prev: DatabaseState,
  next: DatabaseState
): Promise<void> {
  // 1. Categories
  const catDiff = diffById(prev.categories, next.categories, (c) => c.id);
  if (catDiff.upserts.length > 0) {
    const { error } = await client.from('categories').upsert(
      catDiff.upserts.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        image_url: c.imageUrl,
        sort_order: c.sortOrder,
        is_active: c.isActive,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('categories.upsert', error);
  }
  if (catDiff.deletedIds.length > 0) {
    const { error } = await client.from('categories').delete().in('id', catDiff.deletedIds);
    logSupabaseError('categories.delete', error);
  }

  // 2. Products (+ images, variants, reviews)
  const prevProdMap = new Map(prev.products.map((p) => [p.id, p]));
  const prodDiff = diffById(prev.products, next.products, (p) => p.id);
  if (prodDiff.upserts.length > 0) {
    const { error } = await client.from('products').upsert(
      prodDiff.upserts.map((p) => ({
        id: p.id,
        category_id: p.categoryId || null,
        category_slug: p.categorySlug,
        slug: p.slug,
        name: p.name,
        collection_label: p.collectionLabel,
        description: p.description,
        material: p.material,
        care: p.care,
        model_note: p.modelNote ?? null,
        base_price: p.basePrice,
        compare_price: p.comparePrice,
        weight_grams: p.weightGrams,
        occasions: p.occasions ?? ['harian'],
        sold_count: p.soldCount,
        is_active: p.isActive,
        created_at: p.createdAt,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('products.upsert', error);

    for (const prod of prodDiff.upserts) {
      const oldProd = prevProdMap.get(prod.id);

      const imgDiff = diffById(oldProd?.images ?? [], prod.images, (img) => img.id);
      if (imgDiff.upserts.length > 0) {
        const { error: imgErr } = await client.from('product_images').upsert(
          imgDiff.upserts.map((img) => ({
            id: img.id,
            product_id: prod.id,
            url: img.url,
            alt: img.alt,
            sort_order: img.sortOrder,
          })),
          { onConflict: 'id' }
        );
        logSupabaseError('product_images.upsert', imgErr);
      }
      if (imgDiff.deletedIds.length > 0) {
        const { error: imgDelErr } = await client
          .from('product_images')
          .delete()
          .in('id', imgDiff.deletedIds);
        logSupabaseError('product_images.delete', imgDelErr);
      }

      const varDiff = diffById(oldProd?.variants ?? [], prod.variants, (v) => v.id);
      if (varDiff.upserts.length > 0) {
        const { error: varErr } = await client.from('product_variants').upsert(
          varDiff.upserts.map((v) => ({
            id: v.id,
            product_id: prod.id,
            color_name: v.colorName,
            color_hex: v.colorHex,
            size: v.size,
            sku: v.sku,
            price: v.price,
            stock: v.stock,
            reserved: v.reserved,
          })),
          { onConflict: 'id' }
        );
        logSupabaseError('product_variants.upsert', varErr);
      }
      if (varDiff.deletedIds.length > 0) {
        const { error: varDelErr } = await client
          .from('product_variants')
          .delete()
          .in('id', varDiff.deletedIds);
        logSupabaseError('product_variants.delete', varDelErr);
      }

      const revDiff = diffById(oldProd?.reviews ?? [], prod.reviews, (r) => r.id);
      if (revDiff.upserts.length > 0) {
        const { error: revErr } = await client.from('reviews').upsert(
          revDiff.upserts.map((r) => ({
            id: r.id,
            product_id: prod.id,
            author_name: r.authorName || 'Pembeli FAZCH',
            verified: r.verified,
            rating: r.rating,
            body: r.body,
            variant_label: r.variantLabel,
            status: 'published',
            created_at: r.createdAt,
          })),
          { onConflict: 'id' }
        );
        logSupabaseError('reviews.upsert', revErr);
      }
      if (revDiff.deletedIds.length > 0) {
        const { error: revDelErr } = await client.from('reviews').delete().in('id', revDiff.deletedIds);
        logSupabaseError('reviews.delete', revDelErr);
      }
    }
  }
  if (prodDiff.deletedIds.length > 0) {
    const { error } = await client.from('products').delete().in('id', prodDiff.deletedIds);
    logSupabaseError('products.delete', error);
  }

  // 3. Banners
  const banDiff = diffById(prev.banners, next.banners, (b) => b.id);
  if (banDiff.upserts.length > 0) {
    const { error } = await client.from('banners').upsert(
      banDiff.upserts.map((b) => ({
        id: b.id,
        slot: b.slot,
        eyebrow: b.eyebrow ?? '',
        title: b.title,
        subtitle: b.subtitle,
        image_url: b.imageUrl,
        video_url: b.videoUrl ?? null,
        cta_label: b.ctaLabel,
        cta_url: b.ctaUrl,
        metadata: b.metadata ?? {},
        starts_at: b.startsAt || null,
        ends_at: b.endsAt || null,
        sort_order: b.sortOrder,
        is_active: b.isActive,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('banners.upsert', error);
  }
  if (banDiff.deletedIds.length > 0) {
    const { error } = await client.from('banners').delete().in('id', banDiff.deletedIds);
    logSupabaseError('banners.delete', error);
  }

  // 4. Bundles
  const bndDiff = diffById(prev.bundles, next.bundles, (b) => b.id);
  if (bndDiff.upserts.length > 0) {
    const { error } = await client.from('bundles').upsert(
      bndDiff.upserts.map((b) => ({
        id: b.id,
        slug: b.slug,
        title: b.title,
        subtitle: b.subtitle,
        description: b.description,
        image_url: b.imageUrl,
        items: b.items,
        discount_percent: b.discountPercent,
        bundle_price: b.bundlePrice,
        sort_order: b.sortOrder,
        is_active: b.isActive,
        created_at: b.createdAt,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('bundles.upsert', error);
  }
  if (bndDiff.deletedIds.length > 0) {
    const { error } = await client.from('bundles').delete().in('id', bndDiff.deletedIds);
    logSupabaseError('bundles.delete', error);
  }

  // 5. Lookbooks
  const lookDiff = diffById(prev.lookbooks, next.lookbooks, (l) => l.id);
  if (lookDiff.upserts.length > 0) {
    const { error } = await client.from('lookbooks').upsert(
      lookDiff.upserts.map((l) => ({
        id: l.id,
        title: l.title,
        caption: l.caption,
        image_url: l.imageUrl,
        video_url: l.videoUrl ?? null,
        product_ids: l.productIds,
        sort_order: l.sortOrder,
        is_active: l.isActive,
        created_at: l.createdAt,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('lookbooks.upsert', error);
  }
  if (lookDiff.deletedIds.length > 0) {
    const { error } = await client.from('lookbooks').delete().in('id', lookDiff.deletedIds);
    logSupabaseError('lookbooks.delete', error);
  }

  // 6. Blog Posts
  const postDiff = diffById(prev.posts, next.posts, (p) => p.id);
  if (postDiff.upserts.length > 0) {
    const { error } = await client.from('posts').upsert(
      postDiff.upserts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt,
        body_md: p.bodyMd,
        cover_url: p.coverUrl,
        category: p.category,
        status: p.status,
        published_at: p.publishedAt || null,
        meta_title: p.metaTitle,
        meta_desc: p.metaDesc,
        related_product_slugs: p.relatedProductSlugs,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('posts.upsert', error);
  }
  if (postDiff.deletedIds.length > 0) {
    const { error } = await client.from('posts').delete().in('id', postDiff.deletedIds);
    logSupabaseError('posts.delete', error);
  }

  // 7. FAQs
  const faqDiff = diffById(prev.faqs, next.faqs, (f) => f.id);
  if (faqDiff.upserts.length > 0) {
    const { error } = await client.from('faqs').upsert(
      faqDiff.upserts.map((f) => ({
        id: f.id,
        question: f.question,
        answer: f.answer,
        sort_order: f.sortOrder,
        is_active: f.isActive,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('faqs.upsert', error);
  }
  if (faqDiff.deletedIds.length > 0) {
    const { error } = await client.from('faqs').delete().in('id', faqDiff.deletedIds);
    logSupabaseError('faqs.delete', error);
  }

  // 8. Site Settings & Admin Credential Hash
  if (
    JSON.stringify(prev.settings) !== JSON.stringify(next.settings) ||
    prev.adminCredentialHash !== next.adminCredentialHash
  ) {
    const s = next.settings;
    const rows: Array<{ key: string; value: unknown }> = [
      { key: 'free_shipping', value: { enabled: s.freeShippingEnabled, threshold: s.freeShippingThreshold } },
      { key: 'announcement', value: { announcementText: s.announcementText ?? '' } },
      { key: 'material_highlight', value: s.materialHighlight ?? DEFAULT_MATERIAL_HIGHLIGHT },
      {
        key: 'exchange_policy',
        value: {
          enabled: s.exchangePolicyEnabled,
          days: s.exchangePolicyDays,
          summary: s.exchangePolicySummary,
          terms: s.exchangePolicyTerms,
        },
      },
      {
        key: 'contact',
        value: {
          email: s.contactEmail,
          whatsapp: s.contactWhatsapp,
          address: s.contactAddress,
          hours: s.contactHours,
          mapUrl: s.contactMapUrl ?? '',
        },
      },
      { key: 'shipping_provider', value: { mode: s.shippingProviderMode ?? 'mock' } },
    ];
    if (next.adminCredentialHash) {
      rows.push({ key: 'admin_credential', value: { hash: next.adminCredentialHash } });
    }
    const { error } = await client.from('site_settings').upsert(rows, { onConflict: 'key' });
    logSupabaseError('site_settings.upsert', error);
  }

  // 9. Orders (+ items, events)
  const prevOrderMap = new Map(prev.orders.map((o) => [o.id, o]));
  const orderDiff = diffById(prev.orders, next.orders, (o) => o.id);
  if (orderDiff.upserts.length > 0) {
    const { error } = await client.from('orders').upsert(
      orderDiff.upserts.map((o) => ({
        id: o.id,
        order_no: o.orderNo,
        user_id: o.userId,
        customer_name: o.customerName,
        customer_phone: o.customerPhone,
        shipping_address: o.shippingAddress,
        area_code: o.shippingAddress.areaCode,
        courier: o.courier,
        service: o.service,
        estimated_arrival: o.estimatedArrival,
        shipping_cost: o.shippingCost,
        free_shipping_applied: o.freeShippingApplied,
        bundle_discount: o.bundleDiscount ?? 0,
        applied_bundles: o.appliedBundles ?? [],
        subtotal: o.subtotal,
        total: o.total,
        status: o.status,
        payment_status: o.paymentStatus,
        payment_method: o.paymentMethod,
        payment_code: o.paymentCode,
        midtrans_order_id: o.midtransOrderId,
        expires_at: o.expiresAt,
        tracking_no: o.trackingNo,
        created_at: o.createdAt,
      })),
      { onConflict: 'id' }
    );
    logSupabaseError('orders.upsert', error);

    for (const ord of orderDiff.upserts) {
      const oldOrd = prevOrderMap.get(ord.id);
      if (!oldOrd || JSON.stringify(oldOrd.items) !== JSON.stringify(ord.items)) {
        const { error: itemErr } = await client.from('order_items').upsert(
          ord.items.map((item, idx) => ({
            id: `oi-${ord.id}-${idx + 1}`,
            order_id: ord.id,
            variant_id: item.variantId || null,
            product_id: item.productId,
            product_slug: item.productSlug,
            name_snapshot: item.nameSnapshot,
            color_name: item.colorName,
            size: item.size,
            image_url: item.imageUrl,
            price_snapshot: item.priceSnapshot,
            qty: item.qty,
          })),
          { onConflict: 'id' }
        );
        logSupabaseError('order_items.upsert', itemErr);
      }

      const evtDiff = diffById(oldOrd?.events ?? [], ord.events, (e) => e.id);
      if (evtDiff.upserts.length > 0) {
        const { error: evtErr } = await client.from('order_events').upsert(
          evtDiff.upserts.map((e) => ({
            id: e.id,
            order_id: ord.id,
            status: e.status,
            title: e.title,
            note: e.note,
            created_at: e.createdAt,
          })),
          { onConflict: 'id' }
        );
        logSupabaseError('order_events.upsert', evtErr);
      }
    }
  }

  // 10. Users (profiles, addresses, wishlists)
  const prevUserMap = new Map(prev.users.map((u) => [u.id, u]));
  const userDiff = diffById(prev.users, next.users, (u) => u.id);
  if (userDiff.upserts.length > 0) {
    const profilePayload = userDiff.upserts.map((u) => ({
      id: u.id,
      email: u.email,
      full_name: u.fullName,
      phone: u.phone,
      avatar_url: u.avatarUrl ?? null,
      role: u.role,
      password_hash: u.passwordHash,
      cart_items: u.cartItems,
      created_at: u.createdAt,
    }));
    const { error } = await client.from('profiles').upsert(profilePayload, { onConflict: 'id' });
    if (error && error.message.toLowerCase().includes('avatar_url')) {
      // Fallback if 20261202_avatars_storage.sql migration hasn't been applied yet
      const { error: retryErr } = await client.from('profiles').upsert(
        userDiff.upserts.map((u) => ({
          id: u.id,
          email: u.email,
          full_name: u.fullName,
          phone: u.phone,
          role: u.role,
          password_hash: u.passwordHash,
          cart_items: u.cartItems,
          created_at: u.createdAt,
        })),
        { onConflict: 'id' }
      );
      logSupabaseError('profiles.upsert', retryErr);
    } else {
      logSupabaseError('profiles.upsert', error);
    }

    for (const user of userDiff.upserts) {
      const oldUser = prevUserMap.get(user.id);
      const addrDiff = diffById(oldUser?.addresses ?? [], user.addresses, (a) => a.id);
      if (addrDiff.upserts.length > 0) {
        const { error: addrErr } = await client.from('addresses').upsert(
          addrDiff.upserts.map((a) => ({
            id: a.id,
            user_id: user.id,
            label: a.label,
            recipient_name: a.recipientName,
            phone: a.phone,
            area_code: a.areaCode,
            area_label: a.areaLabel,
            city: a.city,
            district: a.district,
            postal_code: a.postalCode,
            street_address: a.streetAddress,
            address: a,
            is_default: a.isDefault,
          })),
          { onConflict: 'id' }
        );
        logSupabaseError('addresses.upsert', addrErr);
      }
      if (addrDiff.deletedIds.length > 0) {
        const { error: addrDelErr } = await client
          .from('addresses')
          .delete()
          .in('id', addrDiff.deletedIds);
        logSupabaseError('addresses.delete', addrDelErr);
      }

      const oldWish = new Set(oldUser?.wishlistProductIds ?? []);
      const newWish = new Set(user.wishlistProductIds);
      const addedWish = user.wishlistProductIds.filter((pid) => !oldWish.has(pid));
      const removedWish = (oldUser?.wishlistProductIds ?? []).filter((pid) => !newWish.has(pid));
      if (addedWish.length > 0) {
        const { error: wErr } = await client.from('wishlists').upsert(
          addedWish.map((productId) => ({ user_id: user.id, product_id: productId })),
          { onConflict: 'user_id,product_id' }
        );
        logSupabaseError('wishlists.upsert', wErr);
      }
      if (removedWish.length > 0) {
        const { error: wDelErr } = await client
          .from('wishlists')
          .delete()
          .eq('user_id', user.id)
          .in('product_id', removedWish);
        logSupabaseError('wishlists.delete', wDelErr);
      }
    }
  }

  // 11. New Analytics Events
  const prevAnalyticsKeys = new Set(prev.analytics.map((a) => `${a.timestamp}|${a.event}`));
  const addedAnalytics = next.analytics.filter(
    (a) => !prevAnalyticsKeys.has(`${a.timestamp}|${a.event}`)
  );
  if (addedAnalytics.length > 0) {
    const { error } = await client.from('analytics_events').insert(
      addedAnalytics.map((a) => ({
        id: `ana-${crypto.randomUUID().slice(0, 10)}`,
        event_name: a.event,
        payload: a.payload,
        created_at: a.timestamp,
      }))
    );
    logSupabaseError('analytics_events.insert', error);
  }

  // 12. Newsletter Subscribers
  const prevEmails = new Set(prev.newsletterSubscribers.map((s) => s.email));
  const newSubscribers = next.newsletterSubscribers.filter((s) => !prevEmails.has(s.email));
  if (newSubscribers.length > 0) {
    const { error } = await client.from('newsletter_subscribers').upsert(
      newSubscribers.map((s) => ({ email: s.email, created_at: s.createdAt })),
      { onConflict: 'email' }
    );
    logSupabaseError('newsletter_subscribers.upsert', error);
  }

  // 13. Processed Payment Webhook Keys
  const prevKeys = new Set(prev.processedWebhookKeys);
  const newKeys = next.processedWebhookKeys.filter((k) => !prevKeys.has(k));
  if (newKeys.length > 0) {
    const { error } = await client.from('payment_events').upsert(
      newKeys.map((key) => ({
        id: `pay-${crypto.randomUUID().slice(0, 10)}`,
        idempotency_key: key,
        raw: {},
        signature_ok: true,
      })),
      { onConflict: 'idempotency_key' }
    );
    logSupabaseError('payment_events.upsert', error);
  }
}

const AVATAR_BUCKET = 'avatars';

export async function uploadAvatarToSupabaseStorage(
  client: SupabaseClient,
  userId: string,
  fileName: string,
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  // Ensure `avatars` bucket exists when using service role key
  const { data: buckets } = await client.storage.listBuckets();
  const hasBucket = Array.isArray(buckets) && buckets.some((b) => b.id === AVATAR_BUCKET || b.name === AVATAR_BUCKET);
  if (!hasBucket) {
    const { error: createErr } = await client.storage.createBucket(AVATAR_BUCKET, {
      public: true,
      fileSizeLimit: 5 * 1024 * 1024,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    });
    if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
      throw new Error(`Supabase Storage bucket error: ${createErr.message}`);
    }
  }

  const objectPath = `${userId}/${fileName}`;
  const { error: uploadErr } = await client.storage.from(AVATAR_BUCKET).upload(objectPath, buffer, {
    contentType: mimeType,
    upsert: true,
    cacheControl: '3600',
  });
  if (uploadErr) {
    throw new Error(`Gagal mengunggah avatar ke Supabase Storage: ${uploadErr.message}`);
  }

  const { data } = client.storage.from(AVATAR_BUCKET).getPublicUrl(objectPath);
  return data.publicUrl;
}

export async function deleteAvatarFromSupabaseStorage(
  client: SupabaseClient,
  avatarUrl: string | null | undefined
): Promise<void> {
  if (!avatarUrl) return;
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return;
  const objectPath = decodeURIComponent(avatarUrl.slice(idx + marker.length).split('?')[0]);
  if (!objectPath) return;
  const { error } = await client.storage.from(AVATAR_BUCKET).remove([objectPath]);
  logSupabaseError('avatars.remove', error);
}
