import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  calculateBundleDiscounts,
  calculateOrderTotals,
  mergeLocalAndServerCart,
  mergeLocalAndServerWishlist,
  normalizeWhatsapp,
  selectRecommendations,
} from './src/utils/format.js';
import { isBannerActiveInSlot, isPostPubliclyVisible } from './src/utils/adminMetrics.js';
import {
  changePasswordSchema,
  checkoutFormSchema,
  detectMediaExtension,
  loginSchema,
  mediaUrlSchema,
  newsletterSchema,
  optionalVideoUrlSchema,
  registerSchema,
  reviewCreateSchema,
  trackOrderSchema,
} from './src/utils/schemas.js';
import { shippingProvider } from './src/server/shipping.js';
import {
  AVATARS_DIR,
  db,
  hashPassword,
  nextOrderNumber,
  signSessionToken,
  stockPhaseOf,
  toPublicProfile,
  UPLOADS_DIR,
  verifyMidtransSignature,
  verifyPassword,
  verifySessionToken,
  type SessionPayload,
} from './src/server/store.js';
import {
  deleteAvatarFromSupabaseStorage,
  getSupabaseClient,
  uploadAvatarToSupabaseStorage,
} from './src/server/supabase.js';
import type { AnalyticsPeriod, Order, OrderStatus, PaymentMethodId, Review, ValidatedCartItem } from './src/types/fazch.js';
import { authorizeOwner, installAuthRoutes } from './src/server/auth.js';
import { hostedAuthMiddleware, type HostedAuthConfig } from './src/server/hostedAuth.js';
import { installOwnerRoutes } from './src/server/owner.js';

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'local';
}

function getBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const session = verifySessionToken(getBearerToken(req));
  if (session) req.session = session;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = verifySessionToken(getBearerToken(req));
  if (!session) {
    res.status(401).json({ code: 'UNAUTHORIZED', message: 'Silakan masuk ke akun terlebih dahulu.' });
    return;
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = verifySessionToken(getBearerToken(req));
  if (!session || session.role !== 'admin') {
    res.status(403).json({ code: 'FORBIDDEN', message: 'Akses khusus admin FAZCH.' });
    return;
  }
  req.session = session;
  next();
}

function generatePaymentCode(method: PaymentMethodId, orderNo: string): string {
  const numericSeed = orderNo.replace(/\D/g, '').slice(-8).padStart(8, '4');
  switch (method) {
    case 'va_bca':
      return `39010${numericSeed}`;
    case 'va_mandiri':
      return `88608${numericSeed}`;
    case 'va_bri':
      return `26215${numericSeed}`;
    case 'va_bni':
      return `82770${numericSeed}`;
    case 'qris':
      return `ID.FAZCH.QRIS.${orderNo}`;
    case 'ewallet_gopay':
      return `GOPAY-${orderNo}`;
    case 'ewallet_shopeepay':
      return `SHOPEEPAY-${orderNo}`;
    case 'ewallet_dana':
      return `DANA-${orderNo}`;
  }
}

function formatZodError(err: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join('.') || 'form';
    if (!fields[key]) fields[key] = issue.message;
  }
  return {
    code: 'VALIDATION_ERROR',
    message: err.issues[0]?.message || 'Periksa kembali data yang dimasukkan.',
    fields,
  };
}

function validateCartItemsServerSide(rawItems: Array<{ variantId: string; qty: number }>): {
  items: ValidatedCartItem[];
  hasIssues: boolean;
  totalWeightGrams: number;
} {
  const state = db.getState();
  const items: ValidatedCartItem[] = [];
  let hasIssues = false;
  let totalWeightGrams = 0;

  for (const raw of rawItems) {
    const requestedQty = Math.max(1, Math.min(20, Math.floor(raw.qty || 1)));
    let matchedProduct = null;
    let matchedVariant = null;
    for (const p of state.products) {
      if (!p.isActive) continue;
      const v = p.variants.find((item) => item.id === raw.variantId);
      if (v) {
        matchedProduct = p;
        matchedVariant = v;
        break;
      }
    }

    if (!matchedProduct || !matchedVariant) {
      hasIssues = true;
      continue;
    }

    const available = Math.max(0, matchedVariant.stock - matchedVariant.reserved);
    const unitPrice = matchedVariant.price ?? matchedProduct.basePrice;
    let finalQty = requestedQty;
    let issue: ValidatedCartItem['issue'];
    let issueMessage: string | undefined;

    if (available === 0) {
      finalQty = 0;
      hasIssues = true;
      issue = 'out_of_stock';
      issueMessage = 'Stok varian ini baru saja habis. Hapus item untuk melanjutkan.';
    } else if (requestedQty > available) {
      finalQty = available;
      hasIssues = true;
      issue = 'qty_adjusted';
      issueMessage = `Stok tersisa ${available}. Jumlah disesuaikan otomatis.`;
    }

    totalWeightGrams += matchedProduct.weightGrams * finalQty;
    items.push({
      variantId: matchedVariant.id,
      productId: matchedProduct.id,
      productSlug: matchedProduct.slug,
      name: matchedProduct.name,
      colorName: matchedVariant.colorName,
      colorHex: matchedVariant.colorHex,
      size: matchedVariant.size,
      imageUrl: matchedProduct.images[0]?.url || '',
      unitPrice,
      qty: finalQty,
      availableStock: available,
      lineTotal: unitPrice * finalQty,
      issue,
      issueMessage,
    });
  }

  return { items, hasIssues, totalWeightGrams };
}

function getSafeAdminConfigured(): { envConfigured: boolean; claimed: boolean } {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 8);
  const claimed = Boolean(db.getState().adminCredentialHash);
  return { envConfigured, claimed };
}

export async function createApp(options: { attachFrontend?: boolean; hostedAuth?: HostedAuthConfig | null; hostedAdminPreview?: boolean } = {}): Promise<express.Express> {
  const { attachFrontend = true } = options;
  await db.init();

  const app = express();
  const defaultJsonParser = express.json({ limit: '8mb' });
  const uploadJsonParser = express.json({ limit: '24mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/admin/upload' || req.path === '/api/auth/avatar') {
      uploadJsonParser(req, res, next);
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Basic security headers (no X-Frame-Options to preserve iframe compatibility in preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const ownerMode = options.hostedAdminPreview === true;
  const hostedAdminGuard = hostedAuthMiddleware(options.hostedAuth ?? null, authorizeOwner);
  const protectAdmin: express.RequestHandler = ownerMode ? hostedAdminGuard : requireAdmin;
  if (ownerMode) {
    app.get('/api/admin/status', (_req, res) => {
      res.set('Cache-Control', 'no-store').json({ needsSetup: false, ownerMode: true });
    });
    app.post(['/api/admin/bootstrap', '/api/admin/login'], (_req, res) => res.sendStatus(403));
    app.use(hostedAuthMiddleware(options.hostedAuth ?? null));
    installAuthRoutes(app);
    installOwnerRoutes(app);
    app.patch('/api/admin/users/:id/role', (_req, res) => res.sendStatus(403));
  }

  app.use('/api', async (req, _res, next) => {
    try {
      const force = req.method !== 'GET' && req.method !== 'HEAD';
      await db.refresh(force);
      next();
    } catch (err) {
      next(err);
    }
  });

  if (!process.env.VERCEL) {
    try {
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      app.use('/uploads', express.static(UPLOADS_DIR));
    } catch {
      // Vercel serverless filesystem is read-only; /tmp or remote object storage is used instead
    }
  }

  // --- Public Storefront Bootstrap ---
  app.get('/api/bootstrap', (_req, res) => {
    const state = db.getState();
    const now = Date.now();
    res.json({
      categories: state.categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      products: state.products.filter((p) => p.isActive),
      banners: state.banners
        .filter((b) => isBannerActiveInSlot(b, undefined, now))
        .sort((a, b) => a.sortOrder - b.sortOrder),
      bundles: state.bundles
        .filter((b) => b.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      lookbooks: state.lookbooks
        .filter((l) => l.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      posts: state.posts
        .filter((p) => isPostPubliclyVisible(p, now))
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()),
      faqs: state.faqs.filter((f) => f.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
      sizeCharts: state.sizeCharts,
      settings: state.settings,
    });
  });

  app.get('/api/recommendations', (req, res) => {
    const state = db.getState();
    const recent = typeof req.query.recent === 'string' ? req.query.recent.split(',').filter(Boolean) : [];
    const cart = typeof req.query.cart === 'string' ? req.query.cart.split(',').filter(Boolean) : [];
    const exclude = typeof req.query.exclude === 'string' ? req.query.exclude : undefined;
    const max = Math.min(12, Math.max(1, Number(req.query.max) || 6));
    const products = selectRecommendations({
      products: state.products,
      recentIds: recent,
      cartProductIds: cart,
      excludeProductId: exclude,
      max,
    });
    res.json({ products });
  });

  // --- Live Product Reviews / Comments (R8.10, R19.7) ---
  const sanitizePlainText = (input: string) =>
    input
      .replace(/\0/g, '')
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  app.post('/api/products/:id/reviews', optionalAuth, async (req: AuthedRequest, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`reviews:${ip}`, 10, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak ulasan dikirim. Tunggu sebentar lalu coba lagi.',
      });
      return;
    }

    const parsed = reviewCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const state = db.getState();
    const product = state.products.find(
      (p) => p.isActive && (p.id === req.params.id || p.slug === req.params.id)
    );
    if (!product) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Produk tidak ditemukan.' });
      return;
    }

    const authUser =
      req.session && req.session.role === 'user'
        ? state.users.find((u) => u.id === req.session!.sub)
        : undefined;

    const cleanBody = sanitizePlainText(parsed.data.body);
    if (cleanBody.length < 5) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Komentar minimal 5 karakter yang valid.',
        fields: { body: 'Komentar minimal 5 karakter yang valid.' },
      });
      return;
    }

    const rawAuthor = parsed.data.authorName ?? authUser?.fullName ?? 'Pembeli FAZCH';
    const cleanAuthor = sanitizePlainText(rawAuthor);
    if (cleanAuthor.length < 2) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Nama minimal 2 karakter yang valid.',
        fields: { authorName: 'Nama minimal 2 karakter yang valid.' },
      });
      return;
    }

    const cleanVariant = sanitizePlainText(parsed.data.variantLabel || '');
    const isVerifiedBuyer = Boolean(
      authUser &&
        state.orders.some(
          (o) =>
            (o.userId === authUser.id ||
              normalizeWhatsapp(o.customerPhone) === normalizeWhatsapp(authUser.phone)) &&
            o.paymentStatus === 'settlement' &&
            o.items.some((item) => item.productId === product.id)
        )
    );

    const review: Review = {
      id: `rev-${crypto.randomUUID().slice(0, 10)}`,
      productId: product.id,
      authorName: cleanAuthor,
      verified: isVerifiedBuyer,
      rating: parsed.data.rating,
      body: cleanBody,
      variantLabel: cleanVariant || 'Pengunjung FAZCH',
      createdAt: new Date().toISOString(),
    };

    product.reviews.unshift(review);
    await db.persist();
    res.status(201).json({ review });
  });

  // --- Shipping API (R9, R10) ---
  app.get('/api/shipping/areas', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const areas = await shippingProvider.searchAreas(q);
    res.json({ areas });
  });

  app.post('/api/shipping/rates', async (req, res) => {
    const schema = z.object({
      areaCode: z.string().min(1),
      weightGrams: z.number().int().min(1).max(50000).default(350),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    try {
      const result = await shippingProvider.getRates(parsed.data.areaCode, parsed.data.weightGrams);
      res.json(result);
    } catch {
      res.status(404).json({ code: 'AREA_NOT_FOUND', message: 'Area tujuan tidak ditemukan.' });
    }
  });

  // --- Cart Validation (R9.7, R10.9, R19.6) ---
  app.post('/api/cart/validate', async (req, res) => {
    const schema = z.object({
      items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1).max(20) })),
      areaCode: z.string().optional(),
      shippingRateId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const { items, hasIssues, totalWeightGrams } = validateCartItemsServerSide(parsed.data.items);
    const state = db.getState();
    const settings = state.settings;
    const { bundleDiscount, appliedBundles } = calculateBundleDiscounts({
      items: items.map((i) => ({ productId: i.productId, unitPrice: i.unitPrice, qty: i.qty })),
      bundles: state.bundles,
    });

    let selectedShippingCost: number | null = null;
    if (parsed.data.areaCode) {
      try {
        const rateInfo = await shippingProvider.getRates(parsed.data.areaCode, Math.max(250, totalWeightGrams));
        const chosen =
          rateInfo.rates.find((r) => r.id === parsed.data.shippingRateId) ?? rateInfo.rates[0];
        selectedShippingCost = chosen ? chosen.cost : null;
      } catch {
        selectedShippingCost = null;
      }
    }

    const totals = calculateOrderTotals({
      items: items.map((i) => ({ unitPrice: i.unitPrice, qty: i.qty })),
      bundleDiscount,
      shippingCost: selectedShippingCost,
      freeShippingThreshold: settings.freeShippingThreshold,
      freeShippingEnabled: settings.freeShippingEnabled,
    });

    res.json({
      items,
      hasIssues,
      totalWeightGrams,
      appliedBundles,
      totals,
    });
  });

  // --- Orders & Payment (R10, R12, R19.6) ---
  app.post('/api/orders', optionalAuth, async (req: AuthedRequest, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`orders:${ip}`, 15, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak permintaan pesanan. Tunggu sebentar lalu coba lagi.',
      });
      return;
    }

    const bodySchema = z.object({
      items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1).max(20) })).min(1),
      checkout: checkoutFormSchema,
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const { items: validatedItems, hasIssues, totalWeightGrams } = validateCartItemsServerSide(
      parsed.data.items
    );
    const validPurchasable = validatedItems.filter((i) => i.qty > 0);
    if (validPurchasable.length === 0 || hasIssues) {
      res.status(409).json({
        code: 'STOCK_CHANGED',
        message: 'Beberapa item di keranjang mengalami perubahan stok. Periksa ringkasan pesanan kamu.',
        items: validatedItems,
      });
      return;
    }

    let rateData;
    try {
      rateData = await shippingProvider.getRates(
        parsed.data.checkout.areaCode,
        Math.max(250, totalWeightGrams)
      );
    } catch {
      res.status(400).json({
        code: 'AREA_NOT_FOUND',
        message: 'Area pengiriman tidak ditemukan. Pilih ulang area tujuan.',
        fields: { areaCode: 'Pilih area dari daftar pencarian.' },
      });
      return;
    }

    const chosenRate =
      rateData.rates.find((r) => r.id === parsed.data.checkout.shippingRateId) ?? rateData.rates[0];
    if (!chosenRate) {
      res.status(400).json({
        code: 'SHIPPING_UNAVAILABLE',
        message: 'Metode pengiriman tidak tersedia untuk area ini.',
      });
      return;
    }

    // Reserve stock atomically
    const reservedSoFar: Array<{ variantId: string; qty: number }> = [];
    for (const item of validPurchasable) {
      const ok = db.reserveVariantStock(item.variantId, item.qty);
      if (!ok) {
        // Rollback partial reservations
        for (const r of reservedSoFar) {
          for (const p of db.getState().products) {
            const v = p.variants.find((x) => x.id === r.variantId);
            if (v) v.reserved = Math.max(0, v.reserved - r.qty);
          }
        }
        res.status(409).json({
          code: 'STOCK_CHANGED',
          message: `Stok untuk ${item.name} (${item.size}) tidak mencukupi.`,
        });
        return;
      }
      reservedSoFar.push({ variantId: item.variantId, qty: item.qty });
    }

    const state = db.getState();
    const settings = state.settings;
    const { bundleDiscount, appliedBundles } = calculateBundleDiscounts({
      items: validPurchasable.map((i) => ({
        productId: i.productId,
        unitPrice: i.unitPrice,
        qty: i.qty,
      })),
      bundles: state.bundles,
    });
    const totals = calculateOrderTotals({
      items: validPurchasable.map((i) => ({ unitPrice: i.unitPrice, qty: i.qty })),
      bundleDiscount,
      shippingCost: chosenRate.cost,
      freeShippingThreshold: settings.freeShippingThreshold,
      freeShippingEnabled: settings.freeShippingEnabled,
    });

    const now = new Date();
    const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const orderNo = nextOrderNumber(db.getState().orders, dateStamp);
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

    const newOrder: Order = {
      id: `ord-${crypto.randomUUID().slice(0, 10)}`,
      orderNo,
      userId: req.session?.role === 'user' ? req.session.sub : null,
      customerName: parsed.data.checkout.name,
      customerPhone: parsed.data.checkout.phone,
      shippingAddress: {
        areaCode: rateData.area.code,
        areaLabel: rateData.area.label,
        city: rateData.area.city,
        district: rateData.area.district,
        postalCode: rateData.area.postalCode,
        streetAddress: parsed.data.checkout.streetAddress,
      },
      courier: chosenRate.courier,
      service: chosenRate.service,
      estimatedArrival: chosenRate.estimatedArrivalLabel,
      shippingCost: totals.effectiveShippingCost,
      freeShippingApplied: totals.freeShippingApplied,
      bundleDiscount: totals.bundleDiscount,
      appliedBundles,
      subtotal: totals.subtotal,
      total: totals.total,
      status: 'pending_payment',
      paymentStatus: 'pending',
      paymentMethod: parsed.data.checkout.paymentMethod,
      paymentCode: generatePaymentCode(parsed.data.checkout.paymentMethod, orderNo),
      midtransOrderId: orderNo,
      expiresAt,
      trackingNo: null,
      createdAt: now.toISOString(),
      items: validPurchasable.map((i) => ({
        variantId: i.variantId,
        productId: i.productId,
        productSlug: i.productSlug,
        nameSnapshot: i.name,
        colorName: i.colorName,
        size: i.size,
        imageUrl: i.imageUrl,
        priceSnapshot: i.unitPrice,
        qty: i.qty,
      })),
      events: [
        {
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'pending_payment',
          title: 'Pesanan Dibuat',
          note: `Menunggu pembayaran via ${parsed.data.checkout.paymentMethod.toUpperCase()}. Stok diamankan selama 15 menit.`,
          createdAt: now.toISOString(),
        },
      ],
    };

    db.getState().orders.unshift(newOrder);
    await db.persist();

    res.status(201).json({
      order: newOrder,
      snapToken: `SNAP-${crypto.randomUUID().slice(0, 12)}`,
    });
  });

  // Order status check (requires orderNo + matching phone query, or logged-in owner/admin)
  app.get('/api/orders/:orderNo/status', optionalAuth, (req: AuthedRequest, res) => {
    const orderNo = String(req.params.orderNo || '').trim().toUpperCase();
    const phoneParam = typeof req.query.phone === 'string' ? normalizeWhatsapp(req.query.phone) : '';
    const order = db.getState().orders.find((o) => o.orderNo.toUpperCase() === orderNo);
    if (!order) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pesanan tidak ditemukan.' });
      return;
    }

    const isOwner = req.session && ((!ownerMode && req.session.role === 'admin') || req.session.sub === order.userId);
    const phoneMatches = phoneParam.length >= 10 && normalizeWhatsapp(order.customerPhone) === phoneParam;
    if (!isOwner && !phoneMatches) {
      res.status(403).json({ code: 'FORBIDDEN', message: 'Nomor WhatsApp tidak sesuai dengan pesanan.' });
      return;
    }

    res.json({ order });
  });

  // Midtrans Webhook Handler (R12.3, R19.4)
  app.post('/api/payments/notify', async (req, res) => {
    const schema = z.object({
      order_id: z.string().min(1),
      status_code: z.string().min(1),
      gross_amount: z.string().min(1),
      signature_key: z.string().min(1),
      transaction_status: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      res.status(503).json({
        code: 'WEBHOOK_UNCONFIGURED',
        message: 'MIDTRANS_SERVER_KEY belum dikonfigurasi di server.',
      });
      return;
    }

    const validSig = verifyMidtransSignature({
      orderId: parsed.data.order_id,
      statusCode: parsed.data.status_code,
      grossAmount: parsed.data.gross_amount,
      signatureKey: parsed.data.signature_key,
      serverKey,
    });
    if (!validSig) {
      res.status(401).json({ code: 'INVALID_SIGNATURE', message: 'Signature webhook tidak valid.' });
      return;
    }

    const idempotencyKey = `${parsed.data.order_id}:${parsed.data.transaction_status}`;
    const state = db.getState();
    if (state.processedWebhookKeys.includes(idempotencyKey)) {
      res.json({ ok: true, idempotent: true });
      return;
    }

    const order = state.orders.find((o) => o.midtransOrderId === parsed.data.order_id);
    if (!order) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Order tidak ditemukan.' });
      return;
    }

    if (parsed.data.transaction_status === 'settlement' || parsed.data.transaction_status === 'capture') {
      if (order.paymentStatus !== 'settlement') {
        order.paymentStatus = 'settlement';
        db.applyOrderStatusTransition(order, 'paid');
        order.events.push({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'paid',
          title: 'Pembayaran Terverifikasi',
          note: 'Notifikasi Midtrans diterima. Pesanan masuk antrean pengemasan 24 jam.',
          createdAt: new Date().toISOString(),
        });
      }
    } else if (parsed.data.transaction_status === 'expire') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'expired';
        db.applyOrderStatusTransition(order, 'expired');
      }
    } else if (parsed.data.transaction_status === 'deny' || parsed.data.transaction_status === 'cancel') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'failed';
        db.applyOrderStatusTransition(order, 'failed');
      }
    }

    state.processedWebhookKeys.push(idempotencyKey);
    await db.persist();
    res.json({ ok: true });
  });

  // Sandbox Payment Actions for Preview/Testing (QRIS/VA/E-Wallet settle, expire, fail, or 1-tap recreate EC-3)
  app.post('/api/payments/:orderNo/sandbox-action', async (req, res) => {
    const schema = z.object({
      phone: z.string().min(1),
      action: z.enum(['settle', 'expire', 'fail', 'recreate']),
      paymentMethod: z
        .enum([
          'qris',
          'va_bca',
          'va_mandiri',
          'va_bri',
          'va_bni',
          'ewallet_gopay',
          'ewallet_shopeepay',
          'ewallet_dana',
        ])
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const orderNo = String(req.params.orderNo || '').trim().toUpperCase();
    const order = db.getState().orders.find((o) => o.orderNo.toUpperCase() === orderNo);
    if (!order || normalizeWhatsapp(order.customerPhone) !== normalizeWhatsapp(parsed.data.phone)) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pesanan tidak ditemukan.' });
      return;
    }

    const nowIso = new Date().toISOString();

    if (parsed.data.action === 'settle') {
      if (order.paymentStatus === 'settlement') {
        res.json({ order });
        return;
      }
      if (order.status !== 'pending_payment') {
        res.status(409).json({
          code: 'ORDER_NOT_PENDING',
          message: 'Kode bayar sudah berakhir. Buat kode bayar baru terlebih dahulu.',
        });
        return;
      }
      order.paymentStatus = 'settlement';
      db.applyOrderStatusTransition(order, 'paid');
      order.events.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        status: 'paid',
        title: 'Pembayaran Terverifikasi',
        note: `Pembayaran berhasil melalui ${order.paymentMethod.toUpperCase()}. Pesanan segera diproses.`,
        createdAt: nowIso,
      });
      await db.persist();
      res.json({ order });
      return;
    }

    if (parsed.data.action === 'expire') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'expired';
        order.expiresAt = nowIso;
        db.applyOrderStatusTransition(order, 'expired');
        order.events.push({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'expired',
          title: 'Batas Waktu Pembayaran Berakhir',
          note: 'Stok yang ditahan telah dilepas. Buat kode bayar baru dalam satu ketukan.',
          createdAt: nowIso,
        });
        await db.persist();
      }
      res.json({ order });
      return;
    }

    if (parsed.data.action === 'fail') {
      if (order.status === 'pending_payment') {
        order.paymentStatus = 'failed';
        db.applyOrderStatusTransition(order, 'failed');
        order.events.push({
          id: `evt-${crypto.randomUUID().slice(0, 8)}`,
          status: 'failed',
          title: 'Pembayaran Ditolak Bank / Penyedia',
          note: 'Saldo tidak mencukupi atau transaksi dibatalkan. Kamu dapat mengganti metode pembayaran.',
          createdAt: nowIso,
        });
        await db.persist();
      }
      res.json({ order });
      return;
    }

    // EC-3: 1-tap recreate payment code / switch method keeping all order data intact
    if (parsed.data.action === 'recreate') {
      if (order.paymentStatus === 'settlement') {
        res.json({ order });
        return;
      }
      const nextMethod = parsed.data.paymentMethod ?? order.paymentMethod;
      if (order.status !== 'pending_payment') {
        // Re-reserve stock
        for (const item of order.items) {
          const ok = db.reserveVariantStock(item.variantId, item.qty);
          if (!ok) {
            res.status(409).json({
              code: 'STOCK_CHANGED',
              message: `Maaf, stok untuk ${item.nameSnapshot} (${item.size}) sudah habis.`,
            });
            return;
          }
        }
      }
      order.status = 'pending_payment';
      order.paymentStatus = 'pending';
      order.paymentMethod = nextMethod;
      order.paymentCode = generatePaymentCode(nextMethod, `${order.orderNo}-${Date.now().toString().slice(-3)}`);
      order.expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      order.events.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        status: 'pending_payment',
        title: 'Kode Bayar Baru Dibuat',
        note: `Metode pembayaran: ${nextMethod.toUpperCase()}. Stok kembali diamankan selama 15 menit.`,
        createdAt: nowIso,
      });
      await db.persist();
      res.json({ order });
    }
  });

  // --- Track Order (R13) ---
  app.post('/api/track', (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`track:${ip}`, 20, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak percobaan pelacakan. Coba lagi dalam 1 menit.',
      });
      return;
    }

    const parsed = trackOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const order = db
      .getState()
      .orders.find(
        (o) =>
          o.orderNo.toUpperCase() === parsed.data.orderNo.toUpperCase() &&
          normalizeWhatsapp(o.customerPhone) === parsed.data.phone
      );

    if (!order) {
      // Generic message so we don't leak whether orderNo or phone was wrong (R13.3)
      res.status(404).json({
        code: 'ORDER_NOT_FOUND',
        message: 'Pesanan tidak ditemukan. Pastikan nomor pesanan dan nomor WhatsApp sesuai saat checkout.',
      });
      return;
    }

    res.json({ order });
  });

  // --- Newsletter & Analytics ---
  app.post('/api/newsletter', async (req, res) => {
    const parsed = newsletterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const list = db.getState().newsletterSubscribers;
    if (!list.some((s) => s.email === parsed.data.email)) {
      list.push({ email: parsed.data.email, createdAt: new Date().toISOString() });
      await db.persist();
    }
    res.json({ ok: true, message: 'Terima kasih! Kamu terdaftar untuk info koleksi terbaru FAZCH.' });
  });

  app.post('/api/analytics', async (req, res) => {
    const schema = z.object({
      event: z.string().min(1).max(60),
      payload: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
      timestamp: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'INVALID_EVENT', message: 'Invalid analytics payload' });
      return;
    }
    const analytics = db.getState().analytics;
    analytics.push({
      event: parsed.data.event,
      payload: parsed.data.payload,
      timestamp: parsed.data.timestamp || new Date().toISOString(),
    });
    if (analytics.length > 2000) analytics.splice(0, analytics.length - 2000);
    await db.persist();
    res.json({ ok: true });
  });

  // --- Optional User Account Auth (R14) ---
  app.post('/api/auth/register', async (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan. Coba lagi nanti.' });
      return;
    }
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    if (state.users.some((u) => u.email === parsed.data.email)) {
      res.status(409).json({
        code: 'EMAIL_EXISTS',
        message: 'Email sudah terdaftar. Silakan masuk dengan kata sandi kamu.',
        fields: { email: 'Email sudah terdaftar.' },
      });
      return;
    }

    const user = {
      id: `usr-${crypto.randomUUID().slice(0, 10)}`,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      role: 'user' as const,
      passwordHash: hashPassword(parsed.data.password),
      addresses: [],
      wishlistProductIds: [],
      cartItems: [],
      createdAt: new Date().toISOString(),
    };
    state.users.push(user);

    // Link existing guest orders matching this phone to the new account
    for (const ord of state.orders) {
      if (!ord.userId && normalizeWhatsapp(ord.customerPhone) === user.phone) {
        ord.userId = user.id;
      }
    }
    await db.persist();

    const token = signSessionToken({ sub: user.id, role: 'user', email: user.email });
    res.status(201).json({
      token,
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`auth:${ip}`, 15, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan masuk. Coba lagi nanti.' });
      return;
    }
    const parsed = loginSchema
      .extend({
        localWishlist: z.array(z.string()).optional(),
        localCart: z.array(z.object({ variantId: z.string(), qty: z.number().int().min(1) })).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const user = db.getState().users.find((u) => u.email === parsed.data.email);
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Email atau kata sandi salah.' });
      return;
    }

    // Merge guest cart & wishlist without duplication (R14.5)
    if (parsed.data.localWishlist) {
      user.wishlistProductIds = mergeLocalAndServerWishlist(
        parsed.data.localWishlist,
        user.wishlistProductIds
      );
    }
    if (parsed.data.localCart) {
      user.cartItems = mergeLocalAndServerCart(parsed.data.localCart, user.cartItems);
    }
    await db.persist();

    const token = signSessionToken({ sub: user.id, role: user.role, email: user.email });
    res.json({
      token,
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    res.json({
      profile: toPublicProfile(user),
      wishlistProductIds: user.wishlistProductIds,
      cartItems: user.cartItems,
    });
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      fullName: z.string().trim().min(2).max(80),
      phone: z
        .string()
        .trim()
        .transform(normalizeWhatsapp)
        .refine((v) => /^08\d{8,11}$/.test(v), 'Nomor WhatsApp tidak valid'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    user.fullName = parsed.data.fullName;
    user.phone = parsed.data.phone;
    await db.persist();
    res.json({ profile: toPublicProfile(user) });
  });

  app.post('/api/auth/avatar', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      filename: z.string().trim().min(1).max(160),
      mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      dataBase64: z.string().min(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }

    const cleanBase64 = parsed.data.dataBase64.replace(
      /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
      ''
    );
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0) {
      res.status(400).json({ code: 'EMPTY_FILE', message: 'File gambar tidak boleh kosong.' });
      return;
    }
    const detected = detectMediaExtension(buffer, parsed.data.mimeType);
    if (!detected || detected.mediaType !== 'image') {
      res.status(400).json({
        code: 'INVALID_MEDIA_BYTES',
        message: 'Format gambar harus JPEG, PNG, atau WebP yang valid.',
      });
      return;
    }
    if (buffer.length > detected.maxBytes) {
      res.status(400).json({
        code: 'FILE_TOO_LARGE',
        message: 'Ukuran foto profil maksimal 5 MB.',
      });
      return;
    }

    const fileName = `avatar-${user.id}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}.${detected.ext}`;
    const prevAvatarUrl = user.avatarUrl;
    const supabaseClient = getSupabaseClient();

    try {
      if (supabaseClient) {
        const publicUrl = await uploadAvatarToSupabaseStorage(
          supabaseClient,
          user.id,
          fileName,
          buffer,
          parsed.data.mimeType
        );
        if (prevAvatarUrl && prevAvatarUrl !== publicUrl) {
          await deleteAvatarFromSupabaseStorage(supabaseClient, prevAvatarUrl);
        }
        user.avatarUrl = publicUrl;
      } else if (process.env.VERCEL) {
        res.status(501).json({
          code: 'REMOTE_STORAGE_REQUIRED',
          message: 'Supabase Storage belum dikonfigurasi untuk unggah foto profil di Vercel.',
        });
        return;
      } else {
        if (!fs.existsSync(AVATARS_DIR)) {
          fs.mkdirSync(AVATARS_DIR, { recursive: true });
        }
        const dest = path.resolve(AVATARS_DIR, fileName);
        if (!dest.startsWith(AVATARS_DIR + path.sep)) {
          res.status(400).json({ code: 'INVALID_PATH', message: 'Lokasi file tidak valid.' });
          return;
        }
        fs.writeFileSync(dest, buffer);
        if (prevAvatarUrl && prevAvatarUrl.startsWith('/uploads/avatars/')) {
          const prevFile = path.resolve(AVATARS_DIR, path.basename(prevAvatarUrl));
          if (prevFile.startsWith(AVATARS_DIR + path.sep) && fs.existsSync(prevFile)) {
            fs.unlinkSync(prevFile);
          }
        }
        user.avatarUrl = `/uploads/avatars/${fileName}`;
      }

      await db.persist();
      res.status(201).json({ profile: toPublicProfile(user) });
    } catch (err) {
      res.status(500).json({
        code: 'AVATAR_UPLOAD_FAILED',
        message: err instanceof Error ? err.message : 'Gagal menyimpan foto profil.',
      });
    }
  });

  app.delete('/api/auth/avatar', requireAuth, async (req: AuthedRequest, res) => {
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    const prevAvatarUrl = user.avatarUrl;
    const supabaseClient = getSupabaseClient();
    if (supabaseClient && prevAvatarUrl) {
      await deleteAvatarFromSupabaseStorage(supabaseClient, prevAvatarUrl);
    } else if (!process.env.VERCEL && prevAvatarUrl && prevAvatarUrl.startsWith('/uploads/avatars/')) {
      const prevFile = path.resolve(AVATARS_DIR, path.basename(prevAvatarUrl));
      if (prevFile.startsWith(AVATARS_DIR + path.sep) && fs.existsSync(prevFile)) {
        fs.unlinkSync(prevFile);
      }
    }
    user.avatarUrl = null;
    await db.persist();
    res.json({ profile: toPublicProfile(user) });
  });

  app.post('/api/auth/password', requireAuth, async (req: AuthedRequest, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      res.status(400).json({
        code: 'INVALID_PASSWORD',
        message: 'Kata sandi lama tidak sesuai.',
        fields: { currentPassword: 'Kata sandi lama tidak sesuai.' },
      });
      return;
    }
    user.passwordHash = hashPassword(parsed.data.newPassword);
    await db.persist();
    res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
  });

  app.post('/api/auth/addresses', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      label: z.string().trim().min(2).max(40),
      recipientName: z.string().trim().min(2).max(80),
      phone: z.string().trim().transform(normalizeWhatsapp),
      areaCode: z.string().min(1),
      areaLabel: z.string().min(1),
      city: z.string().min(1),
      district: z.string().min(1),
      postalCode: z.string().min(4),
      streetAddress: z.string().trim().min(10).max(300),
      isDefault: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    if (parsed.data.isDefault || user.addresses.length === 0) {
      user.addresses.forEach((a) => (a.isDefault = false));
    }
    user.addresses.push({
      id: `addr-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      isDefault: parsed.data.isDefault || user.addresses.length === 0,
    });
    await db.persist();
    res.status(201).json({ profile: toPublicProfile(user) });
  });

  app.delete('/api/auth/addresses/:id', requireAuth, async (req: AuthedRequest, res) => {
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
      user.addresses[0].isDefault = true;
    }
    await db.persist();
    res.json({ profile: toPublicProfile(user) });
  });

  app.post('/api/auth/sync', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      wishlistProductIds: z.array(z.string()).optional(),
      cartItems: z.array(z.object({ variantId: z.string(), qty: z.number().int().min(1) })).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    if (parsed.data.wishlistProductIds) user.wishlistProductIds = parsed.data.wishlistProductIds;
    if (parsed.data.cartItems) user.cartItems = parsed.data.cartItems;
    await db.persist();
    res.json({ ok: true });
  });

  app.get('/api/auth/orders', requireAuth, (req: AuthedRequest, res) => {
    const user = db.getState().users.find((u) => u.id === req.session!.sub);
    if (!user) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Akun tidak ditemukan.' });
      return;
    }
    const orders = db
      .getState()
      .orders.filter(
        (o) => o.userId === user.id || normalizeWhatsapp(o.customerPhone) === normalizeWhatsapp(user.phone)
      );
    res.json({ orders });
  });

  // --- Admin Auth & First-Run Claim (R18.1, R19.3) ---
  app.get('/api/admin/status', (_req, res) => {
    const { envConfigured, claimed } = getSafeAdminConfigured();
    res.json({ needsSetup: !envConfigured && !claimed });
  });

  app.post('/api/admin/bootstrap', async (req, res) => {
    const { envConfigured, claimed } = getSafeAdminConfigured();
    if (envConfigured || claimed) {
      res.status(403).json({
        code: 'ALREADY_CONFIGURED',
        message: 'Akses admin sudah dikonfigurasi. Silakan masuk dengan kata sandi admin.',
      });
      return;
    }
    const schema = z.object({
      password: z.string().min(8, 'Kata sandi admin minimal 8 karakter').max(72),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    db.getState().adminCredentialHash = hashPassword(parsed.data.password);
    await db.persist();
    const token = signSessionToken({ sub: 'admin-root', role: 'admin', email: 'admin@fazch.id' });
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = getClientIp(req);
    if (!db.checkRateLimit(`admin-login:${ip}`, 10, 60_000)) {
      res.status(429).json({ code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan masuk admin.' });
      return;
    }
    const schema = z.object({ password: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const envPass = process.env.ADMIN_PASSWORD?.trim();
    let valid = false;
    if (envPass && envPass.length >= 8) {
      const a = Buffer.from(parsed.data.password, 'utf8');
      const b = Buffer.from(envPass, 'utf8');
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (db.getState().adminCredentialHash) {
      valid = verifyPassword(parsed.data.password, db.getState().adminCredentialHash!);
    }

    if (!valid) {
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Kata sandi admin tidak valid.' });
      return;
    }
    const token = signSessionToken({ sub: 'admin-root', role: 'admin', email: 'admin@fazch.id' });
    res.json({ token });
  });

  // --- Admin Protected Endpoints (R18, R21) ---
  app.get('/api/admin/overview', protectAdmin, (req, res) => {
    const state = db.getState();
    const rawPeriod = String(req.query.period || '30d');
    const period: AnalyticsPeriod =
      rawPeriod === '7d' || rawPeriod === '30d' || rawPeriod === '90d' ? rawPeriod : '30d';
    res.json({
      categories: state.categories.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      products: state.products,
      orders: state.orders,
      banners: state.banners.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      bundles: state.bundles.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      lookbooks: state.lookbooks.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      posts: state.posts,
      faqs: state.faqs.slice().sort((a, b) => a.sortOrder - b.sortOrder),
      settings: state.settings,
      funnel: db.computeFunnelMetrics(period),
      customers: db.getCustomerSummaries(),
      users: db.getAdminUsers(),
    });
  });

  app.get('/api/admin/customers', protectAdmin, (_req, res) => {
    res.json({ customers: db.getCustomerSummaries() });
  });

  app.get('/api/admin/users', protectAdmin, (_req, res) => {
    res.json({ users: db.getAdminUsers() });
  });

  app.patch('/api/admin/users/:id/role', protectAdmin, async (req: AuthedRequest, res) => {
    const schema = z.object({
      role: z.enum(['user', 'admin']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const users = db.getState().users;
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pengguna tidak ditemukan.' });
      return;
    }
    if (req.session?.sub === target.id && parsed.data.role !== 'admin') {
      res.status(409).json({
        code: 'CANNOT_SELF_DEMOTE',
        message: 'Kamu tidak dapat menurunkan peran admin milik akun kamu sendiri.',
      });
      return;
    }
    if (parsed.data.role === 'user' && target.role === 'admin') {
      const otherAdmins = users.filter((u) => u.id !== target.id && u.role === 'admin').length;
      const { envConfigured, claimed } = getSafeAdminConfigured();
      if (otherAdmins === 0 && !envConfigured && !claimed) {
        res.status(409).json({
          code: 'LAST_ADMIN',
          message: 'Minimal satu akun admin harus tetap aktif.',
        });
        return;
      }
    }
    target.role = parsed.data.role;
    await db.persist();
    res.json({ user: toPublicProfile(target) });
  });

  // Validated Media Upload (R18.4 — MIME, magic bytes & max 5MB image / 15MB video -> generated filename)
  app.post('/api/admin/upload', protectAdmin, async (req, res) => {
    const schema = z.object({
      filename: z.string().trim().min(1).max(160),
      mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']),
      dataBase64: z.string().min(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const cleanBase64 = parsed.data.dataBase64.replace(
      /^data:(?:image|video)\/[a-zA-Z0-9+.-]+;base64,/,
      ''
    );
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0) {
      res.status(400).json({
        code: 'EMPTY_FILE',
        message: 'File tidak boleh kosong.',
      });
      return;
    }
    const detected = detectMediaExtension(buffer, parsed.data.mimeType);
    if (!detected) {
      res.status(400).json({
        code: 'INVALID_MEDIA_BYTES',
        message: 'Konten file tidak sesuai format JPEG, PNG, WebP, MP4, atau WebM.',
      });
      return;
    }
    if (buffer.length > detected.maxBytes) {
      const limitMb = Math.round(detected.maxBytes / (1024 * 1024));
      res.status(400).json({
        code: 'FILE_TOO_LARGE',
        message: `Ukuran ${detected.mediaType === 'video' ? 'video' : 'gambar'} maksimal ${limitMb} MB.`,
      });
      return;
    }
    const fileName = `fazch-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${detected.ext}`;
    if (process.env.VERCEL) {
      res.status(501).json({
        code: 'REMOTE_STORAGE_REQUIRED',
        message: 'Upload disk lokal tidak tersedia di Vercel Serverless. Gunakan URL HTTPS dari Cloudflare R2 atau Supabase Storage.',
      });
      return;
    }
    try {
      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }
      const dest = path.resolve(UPLOADS_DIR, fileName);
      if (!dest.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ code: 'INVALID_PATH', message: 'Lokasi file tidak valid.' });
        return;
      }
      fs.writeFileSync(dest, buffer);
      res.status(201).json({
        url: `/uploads/${fileName}`,
        size: buffer.length,
        mimeType: parsed.data.mimeType,
        mediaType: detected.mediaType,
      });
    } catch {
      res.status(500).json({
        code: 'UPLOAD_FAILED',
        message: 'Gagal menyimpan file di server. Gunakan URL HTTPS dari Cloudflare R2 atau Supabase Storage.',
      });
    }
  });

  // Categories CRUD (R18.3)
  app.post('/api/admin/categories', protectAdmin, async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80),
      slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/).optional(),
      description: z.string().trim().min(4).max(300).default('Koleksi busana muslim FAZCH'),
      imageUrl: mediaUrlSchema,
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const categories = db.getState().categories;
    const baseSlug =
      parsed.data.slug ||
      parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    if (categories.some((c) => c.slug === baseSlug)) {
      res.status(409).json({
        code: 'SLUG_EXISTS',
        message: 'Slug kategori sudah digunakan.',
        fields: { slug: 'Slug kategori sudah digunakan.' },
      });
      return;
    }
    const category = {
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      slug: baseSlug,
      name: parsed.data.name,
      description: parsed.data.description,
      imageUrl: parsed.data.imageUrl,
      sortOrder: parsed.data.sortOrder ?? categories.length + 1,
      isActive: parsed.data.isActive,
    };
    categories.push(category);
    await db.persist();
    res.status(201).json({ category });
  });

  app.patch('/api/admin/categories/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(80).optional(),
      slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/).optional(),
      description: z.string().trim().max(300).optional(),
      imageUrl: mediaUrlSchema.optional(),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    const category = state.categories.find((c) => c.id === req.params.id);
    if (!category) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Kategori tidak ditemukan.' });
      return;
    }
    if (parsed.data.slug && parsed.data.slug !== category.slug) {
      if (state.categories.some((c) => c.slug === parsed.data.slug && c.id !== category.id)) {
        res.status(409).json({ code: 'SLUG_EXISTS', message: 'Slug kategori sudah digunakan.' });
        return;
      }
      const oldSlug = category.slug;
      category.slug = parsed.data.slug;
      for (const p of state.products) {
        if (p.categoryId === category.id || p.categorySlug === oldSlug) {
          p.categorySlug = parsed.data.slug;
        }
      }
    }
    if (parsed.data.name !== undefined) category.name = parsed.data.name;
    if (parsed.data.description !== undefined) category.description = parsed.data.description;
    if (parsed.data.imageUrl !== undefined) category.imageUrl = parsed.data.imageUrl;
    if (parsed.data.sortOrder !== undefined) category.sortOrder = parsed.data.sortOrder;
    if (parsed.data.isActive !== undefined) category.isActive = parsed.data.isActive;
    await db.persist();
    res.json({ category });
  });

  app.delete('/api/admin/categories/:id', protectAdmin, async (req, res) => {
    const state = db.getState();
    const category = state.categories.find((c) => c.id === req.params.id);
    if (!category) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Kategori tidak ditemukan.' });
      return;
    }
    const inUse = state.products.some((p) => p.categoryId === category.id || p.categorySlug === category.slug);
    if (inUse) {
      res.status(409).json({
        code: 'CATEGORY_IN_USE',
        message: 'Kategori masih digunakan oleh produk aktif/draft. Pindahkan produk terlebih dahulu.',
      });
      return;
    }
    state.categories = state.categories.filter((c) => c.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });

  const productVariantInputSchema = z.object({
    id: z.string().optional(),
    colorName: z.string().trim().min(1).max(40),
    colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    size: z.string().trim().min(1).max(16),
    sku: z.string().trim().min(2).max(40).optional(),
    price: z.number().int().min(10000).nullable().optional(),
    stock: z.number().int().min(0).max(9999),
  });

  const productImageInputSchema = z.object({
    id: z.string().optional(),
    url: mediaUrlSchema,
    alt: z.string().trim().max(160).default(''),
    sortOrder: z.number().int().min(0).optional(),
  });

  app.post('/api/admin/products', protectAdmin, async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(3).max(120),
      slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      categorySlug: z.string().trim().min(1),
      collectionLabel: z.string().trim().min(2).max(40).default('Koleksi Baru'),
      basePrice: z.number().int().min(10000).max(10000000),
      comparePrice: z.number().int().min(10000).max(10000000).nullable().optional(),
      weightGrams: z.number().int().min(50).max(20000).default(320),
      occasions: z.array(z.enum(['harian', 'shalat', 'formal', 'couple'])).optional(),
      modelNote: z.string().trim().max(140).optional(),
      description: z.string().trim().min(10).max(3000),
      material: z.string().trim().min(4).max(400),
      care: z.string().trim().min(4).max(400),
      isActive: z.boolean().default(true),
      imageUrl: mediaUrlSchema.optional(),
      images: z.array(productImageInputSchema).optional(),
      colorName: z.string().trim().min(2).max(40).default('Hitam Arang'),
      colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#1F1F1F'),
      sizes: z.array(z.string().min(1).max(16)).optional(),
      stockPerSize: z.number().int().min(0).max(500).default(10),
      variants: z.array(productVariantInputSchema).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }

    const d = parsed.data;
    const state = db.getState();
    const id = `prod-${crypto.randomUUID().slice(0, 8)}`;
    const slug =
      d.slug ||
      `${d.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${id.slice(-4)}`;

    if (state.products.some((p) => p.slug === slug)) {
      res.status(409).json({
        code: 'SLUG_EXISTS',
        message: 'Slug produk sudah digunakan.',
        fields: { slug: 'Slug produk sudah digunakan.' },
      });
      return;
    }

    const category =
      state.categories.find((c) => c.slug === d.categorySlug) ?? state.categories[0];

    const resolvedImages =
      d.images && d.images.length > 0
        ? d.images.map((img, idx) => ({
            id: img.id || `img-${id}-${idx + 1}`,
            url: img.url,
            alt: img.alt || d.name,
            sortOrder: img.sortOrder ?? idx + 1,
          }))
        : d.imageUrl
          ? [{ id: `img-${id}-1`, url: d.imageUrl, alt: d.name, sortOrder: 1 }]
          : [];

    if (resolvedImages.length === 0) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Minimal satu gambar produk wajib tersedia.',
        fields: { images: 'Tambahkan minimal satu gambar produk.' },
      });
      return;
    }

    const resolvedVariants =
      d.variants && d.variants.length > 0
        ? d.variants.map((v, idx) => ({
            id: v.id || `var-${id}-${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
            productId: id,
            colorName: v.colorName,
            colorHex: v.colorHex,
            size: v.size,
            sku:
              v.sku ||
              `FZC-${id.slice(-4).toUpperCase()}-${v.size.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${idx + 1}`,
            price: v.price ?? null,
            stock: v.stock,
            reserved: 0,
          }))
        : (d.sizes && d.sizes.length > 0 ? d.sizes : ['M', 'L', 'XL']).map((size) => ({
            id: `var-${id}-${size.toLowerCase().replace(/\s+/g, '')}`,
            productId: id,
            colorName: d.colorName,
            colorHex: d.colorHex,
            size,
            sku: `FZC-${id.slice(-4).toUpperCase()}-${size.toUpperCase()}`,
            price: null,
            stock: d.stockPerSize,
            reserved: 0,
          }));

    const product = {
      id,
      categoryId: category?.id || 'cat-pria',
      categorySlug: category?.slug || d.categorySlug,
      slug,
      name: d.name,
      collectionLabel: d.collectionLabel,
      description: d.description,
      material: d.material,
      care: d.care,
      modelNote: d.modelNote || undefined,
      basePrice: d.basePrice,
      comparePrice: d.comparePrice ?? null,
      weightGrams: d.weightGrams,
      occasions: d.occasions && d.occasions.length > 0 ? d.occasions : ['harian' as const],
      soldCount: 0,
      isActive: d.isActive,
      createdAt: new Date().toISOString(),
      images: resolvedImages,
      variants: resolvedVariants,
      reviews: [],
    };

    state.products.unshift(product);
    await db.persist();
    res.status(201).json({ product });
  });

  app.patch('/api/admin/products/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(3).max(120).optional(),
      slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      categorySlug: z.string().trim().min(1).optional(),
      collectionLabel: z.string().trim().min(2).max(40).optional(),
      description: z.string().trim().min(10).max(3000).optional(),
      material: z.string().trim().min(4).max(400).optional(),
      care: z.string().trim().min(4).max(400).optional(),
      modelNote: z.string().trim().max(140).nullable().optional(),
      basePrice: z.number().int().min(10000).max(10000000).optional(),
      comparePrice: z.number().int().min(10000).max(10000000).nullable().optional(),
      weightGrams: z.number().int().min(50).max(20000).optional(),
      occasions: z.array(z.enum(['harian', 'shalat', 'formal', 'couple'])).optional(),
      isActive: z.boolean().optional(),
      images: z.array(productImageInputSchema).min(1).optional(),
      variants: z.array(productVariantInputSchema).min(1).optional(),
      variantStocks: z.array(z.object({ variantId: z.string(), stock: z.number().int().min(0) })).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    const product = state.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Produk tidak ditemukan.' });
      return;
    }
    const d = parsed.data;
    if (d.slug && d.slug !== product.slug) {
      if (state.products.some((p) => p.slug === d.slug && p.id !== product.id)) {
        res.status(409).json({ code: 'SLUG_EXISTS', message: 'Slug produk sudah digunakan.' });
        return;
      }
      product.slug = d.slug;
    }
    if (d.categorySlug !== undefined) {
      const cat = state.categories.find((c) => c.slug === d.categorySlug);
      if (cat) {
        product.categoryId = cat.id;
        product.categorySlug = cat.slug;
      } else {
        product.categorySlug = d.categorySlug;
      }
    }
    if (d.name !== undefined) product.name = d.name;
    if (d.collectionLabel !== undefined) product.collectionLabel = d.collectionLabel;
    if (d.description !== undefined) product.description = d.description;
    if (d.material !== undefined) product.material = d.material;
    if (d.care !== undefined) product.care = d.care;
    if (d.modelNote !== undefined) product.modelNote = d.modelNote || undefined;
    if (d.basePrice !== undefined) product.basePrice = d.basePrice;
    if (d.comparePrice !== undefined) product.comparePrice = d.comparePrice;
    if (d.weightGrams !== undefined) product.weightGrams = d.weightGrams;
    if (d.occasions !== undefined) product.occasions = d.occasions;
    if (d.isActive !== undefined) product.isActive = d.isActive;
    if (d.images) {
      product.images = d.images.map((img, idx) => ({
        id: img.id || `img-${product.id}-${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
        url: img.url,
        alt: img.alt || product.name,
        sortOrder: img.sortOrder ?? idx + 1,
      }));
    }
    if (d.variants) {
      const prevById = new Map(product.variants.map((v) => [v.id, v]));
      product.variants = d.variants.map((v, idx) => {
        const existing = v.id ? prevById.get(v.id) : undefined;
        return {
          id: existing?.id || v.id || `var-${product.id}-${idx + 1}-${crypto.randomUUID().slice(0, 4)}`,
          productId: product.id,
          colorName: v.colorName,
          colorHex: v.colorHex,
          size: v.size,
          sku:
            v.sku ||
            `FZC-${product.id.slice(-4).toUpperCase()}-${v.size.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${idx + 1}`,
          price: v.price ?? null,
          stock: v.stock,
          reserved: existing?.reserved ?? 0,
        };
      });
    }
    if (d.variantStocks) {
      for (const vs of d.variantStocks) {
        const v = product.variants.find((x) => x.id === vs.variantId);
        if (v) v.stock = vs.stock;
      }
    }
    await db.persist();
    res.json({ product });
  });

  app.delete('/api/admin/products/:id', protectAdmin, async (req, res) => {
    const state = db.getState();
    const exists = state.products.some((p) => p.id === req.params.id);
    if (!exists) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Produk tidak ditemukan.' });
      return;
    }
    state.products = state.products.filter((p) => p.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });

  // Bundles CRUD (R5.3, R18.3)
  const bundleItemInputSchema = z.object({
    productId: z.string().trim().min(1),
    qty: z.number().int().min(1).max(10).default(1),
  });

  app.post('/api/admin/bundles', protectAdmin, async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(3).max(120),
      slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      subtitle: z.string().trim().min(2).max(180),
      description: z.string().trim().max(500).default(''),
      imageUrl: mediaUrlSchema,
      items: z.array(bundleItemInputSchema).min(2, 'Bundle minimal terdiri dari 2 item produk'),
      discountPercent: z.number().int().min(1).max(80).nullable().optional(),
      bundlePrice: z.number().int().min(10000).max(20000000).nullable().optional(),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const d = parsed.data;
    if (!d.discountPercent && !d.bundlePrice) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Isi persentase diskon atau harga paket tetap.',
      });
      return;
    }
    const state = db.getState();
    const id = `bnd-${crypto.randomUUID().slice(0, 8)}`;
    const slug =
      d.slug ||
      `${d.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${id.slice(-4)}`;
    if (state.bundles.some((b) => b.slug === slug)) {
      res.status(409).json({ code: 'SLUG_EXISTS', message: 'Slug bundle sudah digunakan.' });
      return;
    }
    const bundle = {
      id,
      slug,
      title: d.title,
      subtitle: d.subtitle,
      description: d.description,
      imageUrl: d.imageUrl,
      items: d.items,
      discountPercent: d.bundlePrice ? null : (d.discountPercent ?? 10),
      bundlePrice: d.bundlePrice ?? null,
      sortOrder: d.sortOrder ?? state.bundles.length + 1,
      isActive: d.isActive,
      createdAt: new Date().toISOString(),
    };
    state.bundles.push(bundle);
    await db.persist();
    res.status(201).json({ bundle });
  });

  app.patch('/api/admin/bundles/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(3).max(120).optional(),
      slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
      subtitle: z.string().trim().min(2).max(180).optional(),
      description: z.string().trim().max(500).optional(),
      imageUrl: mediaUrlSchema.optional(),
      items: z.array(bundleItemInputSchema).min(2).optional(),
      discountPercent: z.number().int().min(1).max(80).nullable().optional(),
      bundlePrice: z.number().int().min(10000).max(20000000).nullable().optional(),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    const bundle = state.bundles.find((b) => b.id === req.params.id);
    if (!bundle) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Bundle tidak ditemukan.' });
      return;
    }
    if (parsed.data.slug && parsed.data.slug !== bundle.slug) {
      if (state.bundles.some((b) => b.slug === parsed.data.slug && b.id !== bundle.id)) {
        res.status(409).json({ code: 'SLUG_EXISTS', message: 'Slug bundle sudah digunakan.' });
        return;
      }
    }
    Object.assign(bundle, parsed.data);
    await db.persist();
    res.json({ bundle });
  });

  app.delete('/api/admin/bundles/:id', protectAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.bundles.some((b) => b.id === req.params.id)) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Bundle tidak ditemukan.' });
      return;
    }
    state.bundles = state.bundles.filter((b) => b.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });

  // Lookbooks CRUD (R5.4, R18.4)
  app.post('/api/admin/lookbooks', protectAdmin, async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(3).max(120),
      caption: z.string().trim().min(3).max(320),
      imageUrl: mediaUrlSchema,
      videoUrl: optionalVideoUrlSchema,
      productIds: z.array(z.string().min(1)).min(1, 'Tandai minimal 1 produk pada look ini'),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    const item = {
      id: `look-${crypto.randomUUID().slice(0, 8)}`,
      title: parsed.data.title,
      caption: parsed.data.caption,
      imageUrl: parsed.data.imageUrl,
      ...(parsed.data.videoUrl ? { videoUrl: parsed.data.videoUrl } : {}),
      productIds: parsed.data.productIds,
      sortOrder: parsed.data.sortOrder ?? state.lookbooks.length + 1,
      isActive: parsed.data.isActive,
      createdAt: new Date().toISOString(),
    };
    state.lookbooks.push(item);
    await db.persist();
    res.status(201).json({ lookbook: item });
  });

  app.patch('/api/admin/lookbooks/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(3).max(120).optional(),
      caption: z.string().trim().min(3).max(320).optional(),
      imageUrl: mediaUrlSchema.optional(),
      videoUrl: optionalVideoUrlSchema,
      productIds: z.array(z.string().min(1)).min(1).optional(),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const item = db.getState().lookbooks.find((l) => l.id === req.params.id);
    if (!item) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Item lookbook tidak ditemukan.' });
      return;
    }
    const { videoUrl, ...rest } = parsed.data;
    Object.assign(item, rest);
    if (videoUrl === null) {
      delete item.videoUrl;
    } else if (videoUrl !== undefined) {
      item.videoUrl = videoUrl;
    }
    await db.persist();
    res.json({ lookbook: item });
  });

  app.delete('/api/admin/lookbooks/:id', protectAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.lookbooks.some((l) => l.id === req.params.id)) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Item lookbook tidak ditemukan.' });
      return;
    }
    state.lookbooks = state.lookbooks.filter((l) => l.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });

  app.patch('/api/admin/orders/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      status: z.enum([
        'pending_payment',
        'paid',
        'processing',
        'shipped',
        'delivered',
        'completed',
        'cancelled',
      ]),
      trackingNo: z.string().trim().max(60).nullable().optional(),
      note: z.string().trim().max(240).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const order = db.getState().orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Pesanan tidak ditemukan.' });
      return;
    }

    const titles: Record<OrderStatus, string> = {
      pending_payment: 'Menunggu Pembayaran',
      paid: 'Pembayaran Terverifikasi',
      processing: 'Barang Terverifikasi & Dikemas',
      shipped: 'Dikirim oleh Kurir',
      delivered: 'Terkirim ke Alamat Tujuan',
      completed: 'Pesanan Selesai',
      expired: 'Kedaluwarsa',
      cancelled: 'Pesanan Dibatalkan',
      failed: 'Pembayaran Gagal',
    };

    const prevStatus = order.status;
    if (stockPhaseOf(prevStatus) === 'released' && stockPhaseOf(parsed.data.status) !== 'released') {
      res.status(409).json({
        code: 'ORDER_CLOSED',
        message:
          'Pesanan ini sudah berakhir (dibatalkan, kedaluwarsa, atau gagal) sehingga stoknya sudah dikembalikan. ' +
          'Pesanan tidak dapat diaktifkan kembali; minta pembeli membuat pesanan baru dari katalog.',
      });
      return;
    }

    const stockEffect = db.applyOrderStatusTransition(order, parsed.data.status);
    if (stockEffect === 'commit') {
      order.paymentStatus = 'settlement';
    }
    if (parsed.data.trackingNo !== undefined) {
      order.trackingNo = parsed.data.trackingNo || null;
    }
    const stockNote =
      stockEffect === 'restock'
        ? 'Stok dikembalikan ke inventori.'
        : stockEffect === 'release'
          ? 'Stok yang ditahan untuk pesanan ini telah dilepas.'
          : stockEffect === 'commit'
            ? 'Stok telah dikurangi dari inventori.'
            : null;
    order.events.push({
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      status: parsed.data.status,
      title: titles[parsed.data.status],
      note:
        parsed.data.note ||
        (parsed.data.trackingNo
          ? `Nomor resi diperbarui: ${parsed.data.trackingNo}`
          : `Status diperbarui oleh admin menjadi ${titles[parsed.data.status]}.`),
      createdAt: new Date().toISOString(),
    });
    if (stockNote) {
      order.events.push({
        id: `evt-${crypto.randomUUID().slice(0, 8)}`,
        status: parsed.data.status,
        title: 'Inventori Diperbarui',
        note: stockNote,
        createdAt: new Date().toISOString(),
      });
    }
    await db.persist();
    res.json({ order });
  });

  app.post('/api/admin/banners', protectAdmin, async (req, res) => {
    const schema = z.object({
      slot: z.enum(['hero', 'promo', 'category_tile']).default('promo'),
      eyebrow: z.string().trim().max(80).optional(),
      title: z.string().trim().min(2).max(120),
      subtitle: z.string().trim().min(2).max(320),
      ctaLabel: z.string().trim().min(1).max(40),
      ctaUrl: z.string().trim().startsWith('/'),
      imageUrl: mediaUrlSchema,
      videoUrl: optionalVideoUrlSchema,
      metadata: z.record(z.string(), z.string()).optional(),
      startsAt: z.string().default('2026-01-01T00:00:00.000Z'),
      endsAt: z.string().default('2028-12-31T23:59:59.000Z'),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const banners = db.getState().banners;
    const { videoUrl, ...rest } = parsed.data;
    const banner = {
      id: `ban-${crypto.randomUUID().slice(0, 8)}`,
      ...rest,
      ...(videoUrl ? { videoUrl } : {}),
      eyebrow: parsed.data.eyebrow ?? '',
      metadata: parsed.data.metadata ?? {},
      sortOrder: parsed.data.sortOrder ?? banners.filter((b) => b.slot === parsed.data.slot).length + 1,
    };
    banners.push(banner);
    await db.persist();
    res.status(201).json({ banner });
  });

  app.patch('/api/admin/banners/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      slot: z.enum(['hero', 'promo', 'category_tile']).optional(),
      eyebrow: z.string().trim().max(80).optional(),
      title: z.string().trim().min(2).max(120).optional(),
      subtitle: z.string().trim().min(2).max(320).optional(),
      ctaLabel: z.string().trim().min(1).max(40).optional(),
      ctaUrl: z.string().trim().startsWith('/').optional(),
      imageUrl: mediaUrlSchema.optional(),
      videoUrl: optionalVideoUrlSchema,
      metadata: z.record(z.string(), z.string()).optional(),
      startsAt: z.string().optional(),
      endsAt: z.string().optional(),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const banner = db.getState().banners.find((b) => b.id === req.params.id);
    if (!banner) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Banner tidak ditemukan.' });
      return;
    }
    const { videoUrl, ...rest } = parsed.data;
    Object.assign(banner, rest);
    if (videoUrl === null) {
      delete banner.videoUrl;
    } else if (videoUrl !== undefined) {
      banner.videoUrl = videoUrl;
    }
    await db.persist();
    res.json({ banner });
  });

  app.delete('/api/admin/banners/:id', protectAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.banners.some((b) => b.id === req.params.id)) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Banner tidak ditemukan.' });
      return;
    }
    state.banners = state.banners.filter((b) => b.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });

  app.post('/api/admin/posts', protectAdmin, async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(5).max(140),
      slug: z.string().trim().min(2).max(140).regex(/^[a-z0-9-]+$/).optional(),
      category: z.string().trim().min(2).max(40),
      excerpt: z.string().trim().min(10).max(300),
      bodyMd: z.string().trim().min(20),
      status: z.enum(['draft', 'scheduled', 'published']).default('published'),
      publishedAt: z.string().optional(),
      coverUrl: mediaUrlSchema,
      metaTitle: z.string().trim().max(160).optional(),
      metaDesc: z.string().trim().max(300).optional(),
      relatedProductSlugs: z.array(z.string()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    const id = `post-${crypto.randomUUID().slice(0, 8)}`;
    const slug =
      parsed.data.slug ||
      `${parsed.data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${id.slice(-4)}`;
    if (state.posts.some((p) => p.slug === slug)) {
      res.status(409).json({ code: 'SLUG_EXISTS', message: 'Slug artikel sudah digunakan.' });
      return;
    }
    const post = {
      id,
      slug,
      title: parsed.data.title,
      category: parsed.data.category,
      excerpt: parsed.data.excerpt,
      bodyMd: parsed.data.bodyMd,
      status: parsed.data.status,
      coverUrl: parsed.data.coverUrl,
      publishedAt: parsed.data.publishedAt || new Date().toISOString(),
      metaTitle: parsed.data.metaTitle || `${parsed.data.title} — Jurnal FAZCH`,
      metaDesc: parsed.data.metaDesc || parsed.data.excerpt,
      relatedProductSlugs: parsed.data.relatedProductSlugs ?? ['koko-kurta-linen-arkan'],
    };
    state.posts.unshift(post);
    await db.persist();
    res.status(201).json({ post });
  });

  app.patch('/api/admin/posts/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      title: z.string().trim().min(5).max(140).optional(),
      slug: z.string().trim().min(2).max(140).regex(/^[a-z0-9-]+$/).optional(),
      category: z.string().trim().min(2).max(40).optional(),
      excerpt: z.string().trim().min(10).max(300).optional(),
      bodyMd: z.string().trim().min(20).optional(),
      status: z.enum(['draft', 'scheduled', 'published']).optional(),
      publishedAt: z.string().optional(),
      coverUrl: mediaUrlSchema.optional(),
      metaTitle: z.string().trim().max(160).optional(),
      metaDesc: z.string().trim().max(300).optional(),
      relatedProductSlugs: z.array(z.string()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const state = db.getState();
    const post = state.posts.find((p) => p.id === req.params.id);
    if (!post) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Artikel tidak ditemukan.' });
      return;
    }
    if (parsed.data.slug && parsed.data.slug !== post.slug) {
      if (state.posts.some((p) => p.slug === parsed.data.slug && p.id !== post.id)) {
        res.status(409).json({ code: 'SLUG_EXISTS', message: 'Slug artikel sudah digunakan.' });
        return;
      }
    }
    Object.assign(post, parsed.data);
    await db.persist();
    res.json({ post });
  });

  app.delete('/api/admin/posts/:id', protectAdmin, async (req, res) => {
    const state = db.getState();
    if (!state.posts.some((p) => p.id === req.params.id)) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'Artikel tidak ditemukan.' });
      return;
    }
    state.posts = state.posts.filter((p) => p.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });

  app.post('/api/admin/faqs', protectAdmin, async (req, res) => {
    const schema = z.object({
      question: z.string().trim().min(5).max(200),
      answer: z.string().trim().min(10).max(1000),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const faqs = db.getState().faqs;
    const faq = {
      id: `faq-${crypto.randomUUID().slice(0, 8)}`,
      question: parsed.data.question,
      answer: parsed.data.answer,
      sortOrder: parsed.data.sortOrder ?? faqs.length + 1,
      isActive: parsed.data.isActive,
    };
    faqs.push(faq);
    await db.persist();
    res.status(201).json({ faq });
  });

  app.patch('/api/admin/faqs/:id', protectAdmin, async (req, res) => {
    const schema = z.object({
      question: z.string().trim().min(5).max(200).optional(),
      answer: z.string().trim().min(10).max(1000).optional(),
      sortOrder: z.number().int().min(0).max(999).optional(),
      isActive: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    const faq = db.getState().faqs.find((f) => f.id === req.params.id);
    if (!faq) {
      res.status(404).json({ code: 'NOT_FOUND', message: 'FAQ tidak ditemukan.' });
      return;
    }
    Object.assign(faq, parsed.data);
    await db.persist();
    res.json({ faq });
  });

  app.delete('/api/admin/faqs/:id', protectAdmin, async (req, res) => {
    db.getState().faqs = db.getState().faqs.filter((f) => f.id !== req.params.id);
    await db.persist();
    res.json({ ok: true });
  });

  app.patch('/api/admin/settings', protectAdmin, async (req, res) => {
    const schema = z.object({
      freeShippingThreshold: z.number().int().min(0).max(5000000).optional(),
      freeShippingEnabled: z.boolean().optional(),
      announcementText: z.string().trim().max(220).optional(),
      materialHighlight: z
        .object({
          eyebrow: z.string().trim().min(2).max(80),
          title: z.string().trim().min(3).max(140),
          subtitle: z.string().trim().min(4).max(320),
          body: z.string().trim().min(4).max(600),
          imageUrl: mediaUrlSchema,
          highlights: z.array(z.string().trim().min(2).max(160)).min(1).max(5),
          ctaLabel: z.string().trim().min(2).max(50),
          ctaUrl: z.string().trim().startsWith('/'),
        })
        .optional(),
      exchangePolicyEnabled: z.boolean().optional(),
      exchangePolicyDays: z.number().int().min(1).max(30).optional(),
      exchangePolicySummary: z.string().trim().min(3).max(120).optional(),
      exchangePolicyTerms: z.string().trim().max(1000).optional(),
      contactWhatsapp: z.string().trim().min(8).max(20).optional(),
      contactEmail: z.string().trim().email().optional(),
      contactAddress: z.string().trim().max(300).optional(),
      contactHours: z.string().trim().max(120).optional(),
      contactMapUrl: z.string().trim().max(400).optional(),
      shippingProviderMode: z.enum(['mock', 'biteship', 'rajaongkir']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json(formatZodError(parsed.error));
      return;
    }
    Object.assign(db.getState().settings, parsed.data);
    await db.persist();
    res.json({ settings: db.getState().settings });
  });

  // --- Vite Dev Middleware / Production Static Hosting ---
  if (attachFrontend && !process.env.VERCEL) {
    const isProd = process.env.NODE_ENV === 'production';
    if (!isProd) {
      const vitePkg = 'vite';
      const { createServer: createViteServer } = await import(vitePkg);
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ code: 'INVALID_JSON', message: 'Format JSON permintaan tidak valid.' });
      return;
    }
    console.error(`[FAZCH][API Error] ${req.method} ${req.path}:`, err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan internal server.' });
  });

  return app;
}

export default createApp;

const entryFile = process.argv[1] ? path.resolve(process.argv[1]) : '';
const currentFile = fileURLToPath(import.meta.url);
if (!process.env.VERCEL && entryFile === currentFile) {
  const PORT = Number(process.env.PORT) || 3000;
  createApp({ attachFrontend: true })
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`FAZCH storefront listening on http://0.0.0.0:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start FAZCH server:', err);
      process.exit(1);
    });
}
