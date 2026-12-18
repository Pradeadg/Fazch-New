import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminCustomerSummary,
  AdminUserSummary,
  AnalyticsPeriod,
  Banner,
  BlogPost,
  Bundle,
  Category,
  FaqItem,
  FunnelMetrics,
  LocalCartItem,
  LookbookItem,
  OccasionTag,
  Order,
  OrderStatus,
  Product,
  SiteSettings,
  SizeChart,
  UserAddress,
  UserProfile,
} from '../types/fazch.js';
import { aggregateCustomers, computeAdminOverviewMetrics } from '../utils/adminMetrics.js';
import {
  createSeedBanners,
  createSeedBundles,
  createSeedCategories,
  createSeedFaqs,
  createSeedLookbooks,
  createSeedOrders,
  createSeedPosts,
  createSeedProducts,
  createSeedSettings,
  createSeedSizeCharts,
  DEFAULT_MATERIAL_HIGHLIGHT,
} from './seedData.js';
import { getSupabaseClient, loadStateFromSupabase, syncStateToSupabase } from './supabase.js';
import { hostedCommerceRequired } from './hostedAuth.js';
import type { AuthState } from './authState.js';
import { migrateReviews, type PhotoStatus, type ReviewState } from './reviewData.js';

export type StockPhase = 'reserved' | 'committed' | 'released';

/**
 * Maps an order status to its stock phase (R22.1, design §7A).
 */
export function stockPhaseOf(status: OrderStatus): StockPhase {
  switch (status) {
    case 'pending_payment':
      return 'reserved';
    case 'paid':
    case 'processing':
    case 'shipped':
    case 'delivered':
    case 'completed':
      return 'committed';
    default:
      return 'released';
  }
}

/**
 * Collision-safe daily order number (R22.2, design §7A):
 * highest existing sequence for `FZC-YYYYMMDD-` + 1, verified unique.
 */
export function nextOrderNumber(orders: Array<{ orderNo: string }>, dateStamp: string): string {
  const prefix = `FZC-${dateStamp}-`;
  let max = 0;
  const used = new Set<string>();
  for (const order of orders) {
    const no = String(order.orderNo || '').toUpperCase();
    used.add(no);
    if (no.startsWith(prefix)) {
      const seq = Number.parseInt(no.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > max) max = seq;
    }
  }
  let candidate = max + 1;
  let orderNo = `${prefix}${String(candidate).padStart(3, '0')}`;
  while (used.has(orderNo)) {
    candidate += 1;
    orderNo = `${prefix}${String(candidate).padStart(3, '0')}`;
  }
  return orderNo;
}

export interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl?: string | null;
  role: 'user' | 'admin';
  passwordHash: string;
  addresses: UserAddress[];
  wishlistProductIds: string[];
  cartItems: LocalCartItem[];
  createdAt: string;
  emailVerifiedAt?: number;
}

export interface AnalyticsRecord {
  event: string;
  payload: Record<string, string | number | boolean>;
  timestamp: string;
}

export interface DatabaseState {
  categories: Category[];
  products: Product[];
  sizeCharts: SizeChart[];
  banners: Banner[];
  bundles: Bundle[];
  lookbooks: LookbookItem[];
  posts: BlogPost[];
  faqs: FaqItem[];
  settings: SiteSettings;
  orders: Order[];
  users: StoredUser[];
  adminCredentialHash: string | null;
  newsletterSubscribers: Array<{ email: string; createdAt: string }>;
  analytics: AnalyticsRecord[];
  processedWebhookKeys: string[];
  auth?: AuthState;
  reviewData?: Record<string, ReviewState>;
  reviewPurchaseAccounts?: Record<string, string>;
  reviewAudit?: Array<{ photoId: string; ownerId: string; status: PhotoStatus; at: string }>;
}

const BUNDLED_DATA_DIR = path.resolve(process.cwd(), 'data');
const BUNDLED_STORE_PATH = path.resolve(BUNDLED_DATA_DIR, 'fazch-store.json');
// FAZCH_DATA_DIR isolates the store (tests, preview servers) from the real workspace data file (R22.9).
const OVERRIDE_DATA_DIR = process.env.FAZCH_DATA_DIR
  ? path.resolve(process.env.FAZCH_DATA_DIR)
  : null;
const WRITABLE_DATA_DIR =
  OVERRIDE_DATA_DIR ?? (process.env.VERCEL ? path.resolve('/tmp', 'fazch-data') : BUNDLED_DATA_DIR);
const STORE_PATH = path.resolve(WRITABLE_DATA_DIR, 'fazch-store.json');
export const LOCAL_DATA_DIR = WRITABLE_DATA_DIR;
export const UPLOADS_DIR = path.resolve(WRITABLE_DATA_DIR, 'uploads');
export const AVATARS_DIR = path.resolve(UPLOADS_DIR, 'avatars');

// Ephemeral fallback signing key when SESSION_SECRET env var is unset (never written to disk)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export interface SessionPayload {
  sub: string;
  role: 'user' | 'admin';
  email: string;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>, ttlSeconds = 60 * 60 * 24): string {
  const full: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function verifyMidtransSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
  serverKey: string;
}): boolean {
  const raw = `${params.orderId}${params.statusCode}${params.grossAmount}${params.serverKey}`;
  const expected = crypto.createHash('sha512').update(raw).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(params.signatureKey, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function toPublicProfile(user: StoredUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    addresses: user.addresses,
  };
}

export function createFreshSeedState(): DatabaseState {
  const settings = createSeedSettings();
  const orders = createSeedOrders();
  if (process.env.FAZCH_SYNTHETIC_SEED === '1') {
    Object.assign(settings, { contactEmail: 'halo@toko.test', contactWhatsapp: '', contactAddress: 'Alamat demo', contactMapUrl: '' });
    for (const order of orders) {
      order.customerName = 'Pembeli Demo';
      order.shippingAddress.streetAddress = 'Alamat pengiriman demo';
    }
  }
  return {
    categories: createSeedCategories(),
    products: createSeedProducts(),
    sizeCharts: createSeedSizeCharts(),
    banners: createSeedBanners(),
    bundles: createSeedBundles(),
    lookbooks: createSeedLookbooks(),
    posts: createSeedPosts(),
    faqs: createSeedFaqs(),
    settings,
    orders,
    users: [],
    adminCredentialHash: null,
    newsletterSubscribers: [],
    analytics: [
      { event: 'view_item', payload: { productId: 'prod-arkan' }, timestamp: '2026-11-28T08:00:00.000Z' },
      { event: 'add_to_cart', payload: { productId: 'prod-arkan' }, timestamp: '2026-11-28T08:15:00.000Z' },
      { event: 'begin_checkout', payload: { itemCount: 2 }, timestamp: '2026-11-28T08:40:00.000Z' },
      { event: 'payment_initiated', payload: { method: 'qris' }, timestamp: '2026-11-28T08:45:00.000Z' },
      { event: 'payment_success', payload: { method: 'qris' }, timestamp: '2026-11-28T08:47:00.000Z' },
    ],
    processedWebhookKeys: [],
  };
}

function normalizePublicAssetUrl(url: string | null | undefined): string {
  const value = (url || '').trim();
  return value.startsWith('/src/assets/images/')
    ? value.replace('/src/assets/images/', '/assets/images/')
    : value;
}

function normalizeBanners(rawBanners: Banner[], fallbackBanners: Banner[]): Banner[] {
  const normalized = rawBanners.map((b) => {
    const cleanVideoUrl = typeof b.videoUrl === 'string' && b.videoUrl.trim() ? b.videoUrl.trim() : undefined;
    return {
      ...b,
      imageUrl: normalizePublicAssetUrl(b.imageUrl),
      slot: b.slot ?? 'promo',
      eyebrow: b.eyebrow ?? '',
      metadata: b.metadata ?? {},
      endsAt: b.endsAt ?? '',
      ...(cleanVideoUrl ? { videoUrl: cleanVideoUrl } : { videoUrl: undefined }),
    };
  });
  const hasHero = normalized.some((b) => b.slot === 'hero');
  const hasTiles = normalized.some((b) => b.slot === 'category_tile');
  const additions: Banner[] = [];
  if (!hasHero) {
    additions.push(...fallbackBanners.filter((b) => b.slot === 'hero'));
  }
  if (!hasTiles) {
    additions.push(...fallbackBanners.filter((b) => b.slot === 'category_tile'));
  }
  return [...normalized, ...additions];
}

function normalizeLookbooks(rawLookbooks: LookbookItem[]): LookbookItem[] {
  return rawLookbooks.map((l) => {
    const cleanVideoUrl = typeof l.videoUrl === 'string' && l.videoUrl.trim() ? l.videoUrl.trim() : undefined;
    return {
      ...l,
      imageUrl: normalizePublicAssetUrl(l.imageUrl),
      productIds: Array.isArray(l.productIds) ? l.productIds : [],
      ...(cleanVideoUrl ? { videoUrl: cleanVideoUrl } : { videoUrl: undefined }),
    };
  });
}

/**
 * Backward-compatible hydration for existing data/fazch-store.json files.
 */
export function hydrateDatabaseState(parsed: Partial<DatabaseState>): DatabaseState {
  const fresh = createFreshSeedState();
  const seedOccasionById = new Map<string, OccasionTag[]>(
    fresh.products.map((p) => [p.id, p.occasions ?? ['harian']])
  );

  const categories = (Array.isArray(parsed.categories) ? parsed.categories : fresh.categories).map((c) => ({
    ...c,
    imageUrl: normalizePublicAssetUrl(c.imageUrl),
  }));

  const products: Product[] = (Array.isArray(parsed.products) ? parsed.products : fresh.products).map((p) => ({
    ...p,
    images: (Array.isArray(p.images) ? p.images : []).map((img) => ({
      ...img,
      url: normalizePublicAssetUrl(img.url),
    })),
    variants: Array.isArray(p.variants) ? p.variants : [],
    reviews: Array.isArray(p.reviews) ? p.reviews : [],
    occasions:
      Array.isArray(p.occasions) && p.occasions.length > 0
        ? p.occasions
        : (seedOccasionById.get(p.id) ?? (['harian'] as OccasionTag[])),
  }));

  const bundles = (Array.isArray(parsed.bundles) ? parsed.bundles : fresh.bundles).map((b) => ({
    ...b,
    imageUrl: normalizePublicAssetUrl(b.imageUrl),
  }));
  const posts = (Array.isArray(parsed.posts) ? parsed.posts : fresh.posts).map((p) => ({
    ...p,
    coverUrl: normalizePublicAssetUrl(p.coverUrl),
  }));
  const lookbooks = normalizeLookbooks(Array.isArray(parsed.lookbooks) ? parsed.lookbooks : fresh.lookbooks);
  const parsedSettings = parsed.settings ?? ({} as Partial<SiteSettings>);
  const materialHighlight = parsedSettings.materialHighlight
    ? {
        ...DEFAULT_MATERIAL_HIGHLIGHT,
        ...parsedSettings.materialHighlight,
        imageUrl: normalizePublicAssetUrl(
          parsedSettings.materialHighlight.imageUrl || DEFAULT_MATERIAL_HIGHLIGHT.imageUrl
        ),
      }
    : DEFAULT_MATERIAL_HIGHLIGHT;

  return {
    ...fresh,
    ...parsed,
    categories,
    products,
    bundles,
    lookbooks,
    posts,
    banners: normalizeBanners(Array.isArray(parsed.banners) ? parsed.banners : fresh.banners, fresh.banners),
    settings: {
      ...fresh.settings,
      ...parsedSettings,
      announcementText: parsedSettings.announcementText ?? fresh.settings.announcementText ?? '',
      materialHighlight,
    },
  };
}

class FazchStore {
  private state: DatabaseState;
  private lastSyncedState: DatabaseState | null = null;
  private lastRefreshAt = 0;
  private initPromise: Promise<void> | null = null;
  private persistQueue: Promise<void> = Promise.resolve();
  private rateLimits = new Map<string, { count: number; resetAt: number }>();

  constructor() {
    this.state = this.loadInitialState();
  }

  public isUsingSupabase(): boolean {
    return Boolean(getSupabaseClient());
  }

  public async init(readOnly = hostedCommerceRequired()): Promise<void> {
    if (!this.initPromise) {
      if (!readOnly) this.sweepExpiredOrders(false);
      this.initPromise = this.refresh(true, readOnly).then(() => {
        if (readOnly || this.isUsingSupabase()) return;
        const before = Object.keys(this.state.reviewData ?? {}).length;
        migrateReviews(this.state);
        if (Object.keys(this.state.reviewData ?? {}).length !== before && OVERRIDE_DATA_DIR && fs.existsSync(STORE_PATH)) {
          const backup = `${STORE_PATH}.before-review-migration`;
          if (!fs.existsSync(backup)) {
            fs.writeFileSync(backup, fs.readFileSync(STORE_PATH), { flag: 'wx', mode: 0o600, flush: true });
          }
          this.writeLocalState();
        }
      });
    }
    return this.initPromise;
  }

  public async refresh(force = false, readOnly = hostedCommerceRequired()): Promise<void> {
    if (!force && Date.now() - this.lastRefreshAt < 2000) return;

    try {
      const client = getSupabaseClient();
      if (!client) return;
      const remote = await loadStateFromSupabase(client, { separateAuth: readOnly, strict: readOnly });
      this.lastRefreshAt = Date.now();
      if (remote) {
        this.state = hydrateDatabaseState(remote);
        this.lastSyncedState = structuredClone(this.state);
        if (!readOnly) this.sweepExpiredOrders();
      }
    } catch (err) {
      console.warn('[FAZCH][Supabase] refresh failed, continuing with local/memory state:', err);
    }
  }

  public async refreshHostedAdmin(): Promise<boolean> {
    try {
      const client = getSupabaseClient();
      if (!client) return false;
      const access = await client.rpc('fazch_hosted_store_access');
      if (access.error || access.data !== true) return false;
      const remote = await loadStateFromSupabase(client, { separateAuth: true, strict: true });
      if (!remote) return false;
      this.lastRefreshAt = Date.now();
      this.state = hydrateDatabaseState(remote);
      this.lastSyncedState = structuredClone(this.state);
      return true;
    } catch {
      return false;
    }
  }

  private loadInitialState(): DatabaseState {
    const candidates: Array<{ dir: string; filePath: string }> = [
      { dir: WRITABLE_DATA_DIR, filePath: STORE_PATH },
    ];
    if (BUNDLED_STORE_PATH !== STORE_PATH && process.env.FAZCH_SYNTHETIC_SEED !== '1') {
      candidates.push({ dir: BUNDLED_DATA_DIR, filePath: BUNDLED_STORE_PATH });
    }
    for (const candidate of candidates) {
      try {
        if (candidate.filePath.startsWith(candidate.dir + path.sep) && fs.existsSync(candidate.filePath)) {
          const raw = fs.readFileSync(candidate.filePath, 'utf8');
          const parsed = JSON.parse(raw) as Partial<DatabaseState>;
          return hydrateDatabaseState(hostedCommerceRequired()
            ? { ...parsed, users: [], auth: undefined, adminCredentialHash: null }
            : parsed);
        }
      } catch (error) {
        if (OVERRIDE_DATA_DIR && candidate.filePath === STORE_PATH) throw error;
        // Fall back to next candidate or fresh seed state if file unreadable
      }
    }
    return createFreshSeedState();
  }

  public async persist(): Promise<void> {
    if (hostedCommerceRequired()) throw new Error('Hosted commerce writes require a transactional adapter');
    try {
      this.writeLocalState();
    } catch {
      // Keep running in memory if filesystem is read-only (e.g. Vercel Serverless)
    }

    try {
      const client = getSupabaseClient();
      if (!client) return Promise.resolve();

      const prevSnapshot = this.lastSyncedState ?? createFreshSeedState();
      const nextSnapshot = structuredClone(this.state);
      this.lastSyncedState = nextSnapshot;

      this.persistQueue = this.persistQueue
        .then(() => syncStateToSupabase(client, prevSnapshot, nextSnapshot))
        .catch((err) => {
          console.warn('[FAZCH][Supabase] sync failed:', err);
        });
      return this.persistQueue;
    } catch (err) {
      console.warn('[FAZCH][Supabase] persist skipped:', err);
      return Promise.resolve();
    }
  }

  private writeLocalState(): void {
    fs.mkdirSync(WRITABLE_DATA_DIR, { recursive: true, mode: 0o700 });
    const temporary = `${STORE_PATH}.next`;
    fs.writeFileSync(temporary, JSON.stringify(this.state, null, 2), { mode: 0o600, flush: true });
    fs.renameSync(temporary, STORE_PATH);
  }

  public commitLocalAuth<T>(update: (state: DatabaseState) => T): T {
    if (process.env.VERCEL || this.isUsingSupabase()) throw new Error('Transactional auth store unavailable');
    const previousUsers = structuredClone(this.state.users);
    const previousAuth = structuredClone(this.state.auth);
    const previousBootstrapHash = this.state.adminCredentialHash;
    const previousReviewData = this.state.reviewData;
    try {
      const result = update(this.state);
      this.writeLocalState();
      return result;
    } catch (error) {
      this.state.users = previousUsers;
      this.state.auth = previousAuth;
      this.state.adminCredentialHash = previousBootstrapHash;
      this.state.reviewData = previousReviewData;
      throw error;
    }
  }

  public commitLocalReviews<T>(update: (state: DatabaseState) => T): T {
    if (process.env.VERCEL || this.isUsingSupabase()) throw new Error('Transactional review store unavailable');
    const previousProducts = structuredClone(this.state.products);
    const previousData = structuredClone(this.state.reviewData);
    const previousAudit = structuredClone(this.state.reviewAudit);
    try {
      const result = update(this.state);
      this.writeLocalState();
      return result;
    } catch (error) {
      this.state.products = previousProducts;
      this.state.reviewData = previousData;
      this.state.reviewAudit = previousAudit;
      throw error;
    }
  }

  public getState(): DatabaseState {
    if (!hostedCommerceRequired()) this.sweepExpiredOrders();
    return this.state;
  }

  public checkRateLimit(bucketKey: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const existing = this.rateLimits.get(bucketKey);
    if (!existing || existing.resetAt <= now) {
      this.rateLimits.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (existing.count >= limit) {
      return false;
    }
    existing.count += 1;
    return true;
  }

  /**
   * Releases reserved stock for expired pending_payment orders (R12.6).
   */
  public sweepExpiredOrders(persistChanges = true): void {
    const now = Date.now();
    let changed = false;
    for (const order of this.state.orders) {
      if (order.status === 'pending_payment' && new Date(order.expiresAt).getTime() <= now) {
        order.paymentStatus = 'expired';
        this.applyOrderStatusTransition(order, 'expired');
        order.events.push({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'expired',
          title: 'Batas Waktu Pembayaran Berakhir',
          note: 'Reservasi stok dilepas otomatis. Kamu dapat membuat kode bayar baru.',
          createdAt: new Date().toISOString(),
        });
        changed = true;
      }
    }
    if (changed && persistChanges) this.persist();
  }

  public reserveVariantStock(variantId: string, qty: number): boolean {
    for (const product of this.state.products) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (variant) {
        const available = variant.stock - variant.reserved;
        if (available < qty) return false;
        variant.reserved += qty;
        return true;
      }
    }
    return false;
  }

  public releaseOrderStock(order: Order): void {
    for (const item of order.items) {
      for (const product of this.state.products) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.reserved = Math.max(0, variant.reserved - item.qty);
        }
      }
    }
  }

  public commitOrderStock(order: Order): void {
    for (const item of order.items) {
      for (const product of this.state.products) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.reserved = Math.max(0, variant.reserved - item.qty);
          variant.stock = Math.max(0, variant.stock - item.qty);
          product.soldCount += item.qty;
        }
      }
    }
  }

  /**
   * Returns committed stock to inventory when a paid/processing order is
   * cancelled (R22.1, design §7A: committed → released).
   */
  public restockOrder(order: Order): void {
    for (const item of order.items) {
      for (const product of this.state.products) {
        const variant = product.variants.find((v) => v.id === item.variantId);
        if (variant) {
          variant.stock += item.qty;
          product.soldCount = Math.max(0, product.soldCount - item.qty);
        }
      }
    }
  }

  /**
   * Single stock state engine (R22.1, design §7A). Applies stock effects based
   * on the phase change between the current and next status. Returns the
   * applied effect so callers can annotate order_events.
   */
  public applyOrderStatusTransition(
    order: Order,
    nextStatus: OrderStatus
  ): 'commit' | 'release' | 'restock' | null {
    const from = stockPhaseOf(order.status);
    const to = stockPhaseOf(nextStatus);
    let effect: 'commit' | 'release' | 'restock' | null = null;
    if (from !== to) {
      if (to === 'committed') {
        this.commitOrderStock(order);
        effect = 'commit';
      } else if (to === 'released') {
        if (from === 'committed') {
          this.restockOrder(order);
          effect = 'restock';
        } else {
          this.releaseOrderStock(order);
          effect = 'release';
        }
      } else if (from === 'released' && to === 'reserved') {
        // Re-activation is rejected by callers; never reserve silently.
        effect = null;
      }
    }
    order.status = nextStatus;
    return effect;
  }

  public computeFunnelMetrics(period: AnalyticsPeriod = '30d'): FunnelMetrics {
    return computeAdminOverviewMetrics({
      period,
      orders: this.state.orders,
      products: this.state.products,
      analytics: this.state.analytics,
    });
  }

  public getCustomerSummaries(): AdminCustomerSummary[] {
    return aggregateCustomers(this.state.orders, this.state.users);
  }

  public getAdminUsers(): AdminUserSummary[] {
    return this.state.users.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role,
      createdAt: u.createdAt,
    }));
  }
}

export const db = new FazchStore();
